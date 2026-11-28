import type {
    GeneratedTechTreeUpdate,
    TechTreeUpdateContext,
    TechTreeUpdateLlmClient
} from '@/ts/types/techtree-generation';
import {
    TECHTREE_UPDATE_SYSTEM_PROMPT,
    buildTechTreeUpdateUserPrompt
} from '@/ts/prompts/techtree-update';
import {
    callLlm,
    isLlmMockEnabled
} from '@/ts/ai/llm-client';
import {
    parseAndValidateTechTreeUpdate
} from '@/ts/util/techtree-update-validator';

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

            if ( base.length <= 14 ) {
                candidates.push( `${ base } Practice` );
            }
        }
    }

    candidates.push( ...FALLBACK_BRANCH_NAMES );
    const picked: string[] = [];

    for ( const candidate of candidates ) {
        const key = candidate.trim().toLowerCase();

        if ( candidate.trim().length >= 3 && !taken.has( key ) ) {
            taken.add( key );
            picked.push( candidate.trim().slice( 0, 22 ) );
        }

        if ( picked.length >= 2 ) {
            break;
        }
    }

    return picked;
};

const pickLeafSubtopicIds = ( ctx: TechTreeUpdateContext ): number[] => {
    const parentsWithChildren = new Set( ctx.existingEdges.map( edge => edge.from ) );
    const leaves = ctx.existingSubtopics.filter( st => !parentsWithChildren.has( st.id ) );

    if ( leaves.length > 0 ) {
        return leaves.slice( -2 ).map( st => st.id );
    }

    const last = ctx.existingSubtopics[ctx.existingSubtopics.length - 1];

    return last ? [ last.id ] : [];
};

export const generateMockTechTreeUpdate = ( ctx: TechTreeUpdateContext ): string => {
    const branchNames = pickUniqueBranchNames( ctx );
    const anchorIds = pickLeafSubtopicIds( ctx );

    if ( branchNames.length === 0 || anchorIds.length === 0 ) {
        return JSON.stringify( {
            'newSubtopics': [],
            'newEdges': []
        } );
    }

    const newSubtopics = branchNames.map( ( name, idx ) => ( {
        'tempId': idx + 1,
        name
    } ) );
    const newEdges: Array<{
        'fromExistingId'?: number;
        'fromNewTempId'?: number;
        'toNewTempId': number;
    }> = [ {
        'fromExistingId': anchorIds[0],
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
    customClient?: TechTreeUpdateLlmClient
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
    const raw = customClient
        ? await customClient( TECHTREE_UPDATE_SYSTEM_PROMPT, userPrompt )
        : await callLlm( TECHTREE_UPDATE_SYSTEM_PROMPT, [ {
            'role': 'user',
            'content': userPrompt
        } ] );

    return {
        'update': parseAndValidateTechTreeUpdate( raw, ctx.existingSubtopics ),
        'usedMock': false
    };
};
