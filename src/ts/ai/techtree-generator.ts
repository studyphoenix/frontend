import type {
    GeneratedTechTree,
    TechTreeLlmClient,
    TechTreePromptContext
} from '@/ts/types/techtree-generation';
import {
    TECHTREE_GENERATION_SYSTEM_PROMPT,
    buildTechTreeUserPrompt
} from '@/ts/prompts/techtree-generation';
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
    parseAndValidateTechTree
} from '@/ts/util/techtree/create-validator';
import {
    prependAssetBlocks
} from '@/ts/ai/asset-payload';
import {
    runWithValidationRetry
} from '@/ts/util/techtree/retry';

export {
    isLlmMockEnabled as isMockAiEnabled
} from '@/ts/ai/llm-client';

const getMockTopicsForCourse = ( subjectName: string ): string[] => {
    const lower = subjectName.toLowerCase();

    if ( lower.includes( 'prob' ) || lower.includes( 'stat' ) ) {
        return [
            'Probability Axioms',
            'Discrete Distributions',
            'Continuous Variables',
            'Expectation & Moments',
            'Joint Distributions',
            'Central Limit Theorem',
            'Confidence Intervals',
            'Hypothesis Testing'
        ];
    }

    if ( lower.includes( 'linear' ) || lower.includes( 'algebra' ) ) {
        return [
            'Vectors & Spaces',
            'Linear Systems',
            'Matrix Algebra',
            'Rank & Nullspace',
            'Determinants',
            'Eigenvalues & Modes',
            'Orthogonality',
            'Spectral Theorem'
        ];
    }

    if ( lower.includes( 'algo' ) || lower.includes( 'data' ) ) {
        return [
            'Asymptotic Bounds',
            'Trees & Heaps',
            'Sorting & Search',
            'Graph Traversal',
            'Shortest Paths',
            'Dynamic Programming',
            'Greedy Algorithms',
            'NP-Completeness'
        ];
    }

    return [
        'Core Foundations',
        'Key Definitions',
        'Formal Models',
        'Core Theorems',
        'Applied Methods',
        'Problem Solving',
        'Advanced Analysis',
        'Exam Synthesis'
    ];
};

export const generateMockTechTreeJson = ( ctx: TechTreePromptContext ): string => {
    const topics = getMockTopicsForCourse( ctx.subjectName );

    return JSON.stringify( {
        'subject': ctx.subjectName.trim() || 'Course',
        'subtopics': [
            {
                'id': 1,
                'name': topics[0],
                'layer': 0
            },
            {
                'id': 2,
                'name': topics[1],
                'layer': 1
            },
            {
                'id': 3,
                'name': topics[2],
                'layer': 1
            },
            {
                'id': 4,
                'name': topics[3],
                'layer': 2
            },
            {
                'id': 5,
                'name': topics[4],
                'layer': 2
            },
            {
                'id': 6,
                'name': topics[5],
                'layer': 2
            },
            {
                'id': 7,
                'name': topics[6],
                'layer': 3
            },
            {
                'id': 8,
                'name': topics[7],
                'layer': 3
            }
        ],
        'edges': [
            {
                'from': 1,
                'to': 2
            },
            {
                'from': 1,
                'to': 3
            },
            {
                'from': 2,
                'to': 4
            },
            {
                'from': 2,
                'to': 5
            },
            {
                'from': 3,
                'to': 5
            },
            {
                'from': 3,
                'to': 6
            },
            {
                'from': 4,
                'to': 7
            },
            {
                'from': 5,
                'to': 7
            },
            {
                'from': 5,
                'to': 8
            },
            {
                'from': 6,
                'to': 8
            }
        ]
    } );
};

export const generateTechTree = async (
    ctx: TechTreePromptContext,
    customClient?: TechTreeLlmClient
): Promise<{
    'tree': GeneratedTechTree;
    'usedMock': boolean;
}> => {
    if ( !customClient && isLlmMockEnabled() ) {
        const rawMock = generateMockTechTreeJson( ctx );

        return {
            'tree': parseAndValidateTechTree( rawMock ),
            'usedMock': true
        };
    }

    const userPrompt = buildTechTreeUserPrompt( ctx );
    const assetBlocks = customClient ? [] : await loadAssetContentBlocks( ctx.assets ?? [] );
    const conversation: LlmMessage[] = prependAssetBlocks( [ {
        'role': 'user',
        'content': userPrompt
    } ], assetBlocks );
    const tree = await runWithValidationRetry( {
        'generate': async ( attempt, previousOutput, previousError ) => {
            if ( attempt > 0 && previousOutput !== null && previousError ) {
                const repairMessage = [
                    `Your previous Tech Tree JSON failed validation: ${ previousError }`,
                    'Fix only the validation issue:',
                    '- Keep every subtopic "name" to 3 to 22 printable ASCII characters (aim for 10 to 18 characters).',
                    '- Ensure all edges form a valid DAG without cycles or self-loops.',
                    'Return ONLY the corrected raw JSON.'
                ].join( '\n' );

                if ( customClient ) {
                    const combinedPrompt = `${ userPrompt }\n\nPrevious output:\n${ previousOutput }\n\n${ repairMessage }`;

                    return await customClient( TECHTREE_GENERATION_SYSTEM_PROMPT, combinedPrompt );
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
                ? await customClient( TECHTREE_GENERATION_SYSTEM_PROMPT, userPrompt )
                : await callLlm( TECHTREE_GENERATION_SYSTEM_PROMPT, conversation, 1536 );
        },
        'parse': raw => parseAndValidateTechTree( raw ),
        'parseFallback': raw => parseAndValidateTechTree( raw, {
            'truncateLongNames': true
        } )
    } );

    return {
        tree,
        'usedMock': false
    };
};
