import type {
    GeneratedTechTreeUpdate,
    NewTechTreeEdge,
    TechTreeLlmClient,
    TechTreeUpdateContext
} from '@/ts/types/techtree-generation';
import {
    TECHTREE_UPDATE_SYSTEM_PROMPT,
    buildTechTreeUpdateUserPrompt
} from '@/ts/prompts/techtree-update';
import {
    callLlm,
    isLlmMockEnabled
} from '@/ts/ai/llm-client';
import type {
    LlmMessage
} from '@/ts/types/ai';
import {
    loadAssetContentBlocks
} from '@/ts/ai/asset-context';
import {
    parseAndValidateTechTreeUpdate
} from '@/ts/util/techtree/update-validator';
import {
    prependAssetBlocks
} from '@/ts/ai/asset-payload';
import {
    runWithValidationRetry
} from '@/ts/util/techtree/retry';

const FALLBACK_BRANCH_NAMES = [
    'Special Topics',
    'Applied Case Study',
    'Worked Examples',
    'Deep Dive Seminar',
    'Exam Review Lab',
    'Advanced Synthesis'
];

const toTopicLabel = ( raw: string ): string | null => {
    const withoutExt = raw.replace( /\.[a-z0-9]{1,5}$/i, '' );
    const cleaned = withoutExt
        .replace( /[_-]+/g, ' ' )
        .replace( /[^\x20-\x7E]/g, '' )
        .replace( /\s+/g, ' ' )
        .trim();

    if ( cleaned.length < 3 ) {
        return null;
    }

    return cleaned.slice( 0, 22 ).trim();
};

const pickUniqueBranchNames = ( ctx: TechTreeUpdateContext ): string[] => {
    const taken = new Set( ctx.existingSubtopics.map( st => st.name.trim().toLowerCase() ) );
    const candidates: string[] = [];
    const sourceAssets = ctx.newAssetNames && ctx.newAssetNames.length > 0
        ? ctx.newAssetNames
        : ctx.assetNames;

    for ( const assetName of sourceAssets ) {
        const base = toTopicLabel( assetName );

        if ( base ) {
            candidates.push( base );

            if ( base.length <= 13 ) {
                candidates.push( `${ base } Practice` );
            }
        }
    }

    candidates.push( ...FALLBACK_BRANCH_NAMES );
    const picked: string[] = [];

    for ( const candidate of candidates ) {
        const normalized = candidate.trim().slice( 0, 22 )
            .trim();
        const key = normalized.toLowerCase();

        if ( normalized.length >= 3 && !taken.has( key ) ) {
            taken.add( key );
            picked.push( normalized );
        }

        if ( picked.length >= 2 ) {
            break;
        }
    }

    return picked;
};

const pickAnchorSubtopicId = ( ctx: TechTreeUpdateContext ): number | null => {
    const parentsWithChildren = new Set( ctx.existingEdges.map( edge => edge.from ) );
    const leaves = ctx.existingSubtopics.filter( st => !parentsWithChildren.has( st.id ) );

    if ( leaves.length > 0 ) {
        return leaves[leaves.length - 1].id;
    }

    return ctx.existingSubtopics[ctx.existingSubtopics.length - 1]?.id ?? null;
};

export const generateMockTechTreeUpdate = ( ctx: TechTreeUpdateContext ): string => {
    const branchNames = pickUniqueBranchNames( ctx );
    const anchorId = pickAnchorSubtopicId( ctx );

    if ( branchNames.length === 0 || anchorId === null ) {
        return JSON.stringify( {
            'newSubtopics': [],
            'newEdges': []
        } );
    }

    const newSubtopics = branchNames.map( ( name, idx ) => ( {
        'tempId': idx + 1,
        name
    } ) );
    const newEdges: NewTechTreeEdge[] = [ {
        'fromExistingId': anchorId,
        'toNewTempId': 1
    } ];

    if ( newSubtopics.length > 1 ) {
        newEdges.push( {
            'fromNewTempId': 1,
            'toNewTempId': 2
        } );
    }

    return JSON.stringify( {
        newSubtopics,
        newEdges
    } );
};

export const generateTechTreeUpdate = async (
    ctx: TechTreeUpdateContext,
    customClient?: TechTreeLlmClient
): Promise<{
    'update': GeneratedTechTreeUpdate;
    'usedMock': boolean;
}> => {
    if ( !customClient && isLlmMockEnabled() ) {
        const rawMock = generateMockTechTreeUpdate( ctx );

        return {
            'update': parseAndValidateTechTreeUpdate( rawMock, ctx.existingSubtopics ),
            'usedMock': true
        };
    }

    const userPrompt = buildTechTreeUpdateUserPrompt( ctx );
    const assetBlocks = customClient ? [] : await loadAssetContentBlocks( ctx.assets ?? [] );
    const conversation: LlmMessage[] = prependAssetBlocks( [ {
        'role': 'user',
        'content': userPrompt
    } ], assetBlocks );
    const update = await runWithValidationRetry( {
        'generate': async ( attempt, previousOutput, previousError ) => {
            if ( attempt > 0 && previousOutput !== null && previousError ) {
                const repairMessage = [
                    `Your previous Tech Tree update JSON failed validation: ${ previousError }`,
                    'Fix only the validation issue:',
                    '- Keep every new subtopic "name" to 3 to 22 printable ASCII characters (aim for 10 to 18 characters).',
                    '- Ensure every new subtopic attaches to an existing node without cycles or targeting existing nodes.',
                    'Return ONLY the corrected raw JSON.'
                ].join( '\n' );

                if ( customClient ) {
                    const combinedPrompt = `${ userPrompt }\n\nPrevious output:\n${ previousOutput }\n\n${ repairMessage }`;

                    return await customClient( TECHTREE_UPDATE_SYSTEM_PROMPT, combinedPrompt );
                }

                conversation.push(
                    {
                        'role': 'assistant',
                        'content': previousOutput
                    },
                    {
                        'role': 'user',
                        'content': repairMessage
                    }
                );
            }

            return customClient
                ? await customClient( TECHTREE_UPDATE_SYSTEM_PROMPT, userPrompt )
                : await callLlm( TECHTREE_UPDATE_SYSTEM_PROMPT, conversation, 1536 );
        },
        'parse': raw => parseAndValidateTechTreeUpdate( raw, ctx.existingSubtopics ),
        'parseFallback': raw => parseAndValidateTechTreeUpdate( raw, ctx.existingSubtopics, {
            'truncateLongNames': true
        } )
    } );

    return {
        update,
        'usedMock': false
    };
};
