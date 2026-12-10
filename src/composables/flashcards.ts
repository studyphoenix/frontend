import type {
    ControllerBatchUpdateScoreRequest,
    ModelAsset,
    ModelFlashcard,
    ModelSubtopic
} from '@/ts/types/api';
import {
    clampImportanceScore,
    normalizeImportanceScore
} from '@/ts/util/flashcard-ilp';
import {
    createSampleSubtopics
} from '@/composables/techtree-sample';
import {
    generateFlashcards
} from '@/ts/ai/flashcard-generator';
import {
    ref
} from 'vue';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export interface SubtopicFlashcard extends ModelFlashcard {
    'subtopicId': number;
    'subtopicName': string;
}

const BACKENDLESS_SEED_SCORES = [
    0.88,
    0.62,
    0.40
];

const asFlashcards = ( data: unknown ): ModelFlashcard[] => {
    return Array.isArray( data ) ? data : [];
};

const storageKey = ( subtopicId: number | null, chatId: number | null ): string => {
    return subtopicId && subtopicId > 0
        ? `sp-backendless-flashcards-subtopic-${ subtopicId }`
        : `sp-backendless-flashcards-chat-${ chatId ?? 0 }`;
};

const readLocal = ( key: string ): ModelFlashcard[] => {
    try {
        return asFlashcards( JSON.parse( localStorage.getItem( key ) ?? '[]' ) );
    } catch {
        return [];
    }
};

const writeLocal = ( key: string, cards: ModelFlashcard[] ) => {
    try {
        localStorage.setItem( key, JSON.stringify( cards ) );
    } catch { /* */ }
};

export const collectUniqueSubtopics = ( roots: ModelSubtopic[] ): ModelSubtopic[] => {
    const byId = new Map<number, ModelSubtopic>();

    const visit = ( node: ModelSubtopic ) => {
        if ( !byId.has( node.id ) ) {
            byId.set( node.id, node );
        }

        for ( const child of node.children ?? [] ) {
            visit( child );
        }
    };

    for ( const root of roots ) {
        visit( root );
    }

    return Array.from( byId.values() );
};

export const useFlashcards = () => {
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const flashcards = ref<ModelFlashcard[]>( [] );
    const subjectPot = ref<SubtopicFlashcard[]>( [] );
    const loading = ref( false );
    const generating = ref( false );
    const error = ref<string | null>( null );

    const loadFlashcards = async ( subtopicId: number | null, chatId: number | null ): Promise<ModelFlashcard[]> => {
        error.value = null;

        if ( isBackendless ) {
            flashcards.value = readLocal( storageKey( subtopicId, chatId ) ).map( card => ( {
                ...card,
                'score': normalizeImportanceScore( card.score )
            } ) );

            return flashcards.value;
        }

        loading.value = true;

        try {
            const url = subtopicId && subtopicId > 0
                ? `/flashcards/search?subtopic=${ subtopicId }&limit=100`
                : '/flashcards/search?limit=100';
            const res = await request.get( url );

            if ( !res.ok ) {
                throw new Error( `Failed to load flashcards (${ res.status })` );
            }

            flashcards.value = asFlashcards( await res.json() ).map( card => ( {
                ...card,
                'score': normalizeImportanceScore( card.score )
            } ) );

            return flashcards.value;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to load flashcards';
            flashcards.value = [];

            return [];
        } finally {
            loading.value = false;
        }
    };

    const fetchSubjectSubtopics = async ( subjectId: number ): Promise<ModelSubtopic[]> => {
        if ( isBackendless ) {
            return collectUniqueSubtopics( createSampleSubtopics() );
        }

        const res = await request.get( `/subjects/techtree/get/${ subjectId }` );

        if ( !res.ok ) {
            throw new Error( `Failed to load subject subtopics (${ res.status })` );
        }

        const raw = await res.json();

        return collectUniqueSubtopics( Array.isArray( raw ) ? raw : [] );
    };

    const loadSubjectFlashcardPot = async ( subjectId: number ): Promise<SubtopicFlashcard[]> => {
        error.value = null;
        loading.value = true;

        try {
            const subtopicsList = await fetchSubjectSubtopics( subjectId );
            const seenCardIds = new Set<number>();
            const pot: SubtopicFlashcard[] = [];

            if ( isBackendless ) {
                for ( const st of subtopicsList ) {
                    const localCards = readLocal( storageKey( st.id, null ) );

                    for ( const card of localCards ) {
                        if ( !seenCardIds.has( card.id ) ) {
                            seenCardIds.add( card.id );
                            pot.push( {
                                ...card,
                                'score': normalizeImportanceScore( card.score ),
                                'subtopicId': st.id,
                                'subtopicName': st.name
                            } );
                        }
                    }
                }

                subjectPot.value = pot;

                return pot;
            }

            const res = await request.get( '/flashcards/search' );

            if ( !res.ok ) {
                throw new Error( `Failed to load subject flashcards (${ res.status })` );
            }

            const fallbackSubtopic = subtopicsList[0];

            for ( const card of asFlashcards( await res.json() ) ) {
                if ( seenCardIds.has( card.id ) ) {
                    continue;
                }

                seenCardIds.add( card.id );
                const matchedSubtopic = subtopicsList.find( st => {
                    return Boolean( st.name ) && card.name.toLowerCase().includes( st.name.toLowerCase() );
                } ) ?? fallbackSubtopic;

                if ( matchedSubtopic ) {
                    pot.push( {
                        ...card,
                        'score': normalizeImportanceScore( card.score ),
                        'subtopicId': matchedSubtopic.id,
                        'subtopicName': matchedSubtopic.name
                    } );
                }
            }

            subjectPot.value = pot;

            return pot;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to load subject flashcards';
            subjectPot.value = [];

            return [];
        } finally {
            loading.value = false;
        }
    };

    const generateAndSaveFlashcards = async ( options: {
        'subtopicId': number | null;
        'chatId': number | null;
        'topicName': string;
        'assetNames': string[];
        'assets'?: ModelAsset[];
        'count'?: number;
    } ): Promise<ModelFlashcard[]> => {
        error.value = null;
        generating.value = true;

        try {
            const drafts = await generateFlashcards( {
                'topicName': options.topicName,
                'assetNames': options.assetNames,
                'assets': options.assets,
                'existingNames': flashcards.value.map( c => c.name ),
                'count': options.count ?? 4
            } );

            if ( drafts.length === 0 ) {
                return flashcards.value;
            }

            const now = new Date().toISOString();

            if ( isBackendless ) {
                const baseId = Date.now();

                flashcards.value = [
                    ...flashcards.value,
                    ...drafts.map( ( d, idx ) => ( {
                        'id': baseId + idx,
                        'name': d.name,
                        'content': d.content,
                        'completionCount': 0,
                        'score': BACKENDLESS_SEED_SCORES[idx % BACKENDLESS_SEED_SCORES.length],
                        'updatedAt': now
                    } ) )
                ];
                writeLocal( storageKey( options.subtopicId, options.chatId ), flashcards.value );

                return flashcards.value;
            }

            const res = await request.put( '/flashcards/bulk', JSON.stringify( drafts ) );

            if ( !res.ok ) {
                throw new Error( `Failed to bulk create flashcards (${ res.status })` );
            }

            const createdIds = ( await res.json() ) as number[];

            if ( options.subtopicId && options.subtopicId > 0 && createdIds.length > 0 ) {
                try {
                    await request.patch(
                        `/subtopics/associate/flashcards/${ options.subtopicId }`,
                        JSON.stringify( createdIds )
                    );
                } catch { /* optional association */ }
            }

            const createdCards: ModelFlashcard[] = drafts.map( ( draft, idx ) => ( {
                'id': createdIds[idx] ?? ( Date.now() + idx ),
                'name': draft.name,
                'content': draft.content,
                'completionCount': 0,
                'score': 0.5,
                'updatedAt': now
            } ) );

            flashcards.value = [
                ...flashcards.value,
                ...createdCards
            ];

            return flashcards.value;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to create flashcards';

            return flashcards.value;
        } finally {
            generating.value = false;
        }
    };

    const updateFlashcardScores = async (
        nextScores: Record<number, number>,
        subtopicId: number | null,
        chatId: number | null
    ): Promise<void> => {
        const now = new Date().toISOString();
        const clampedMap: Record<number, number> = {};
        const batchRequest: ControllerBatchUpdateScoreRequest = {};

        for ( const [
            rawId,
            rawScore
        ] of Object.entries( nextScores ) ) {
            const clamped = clampImportanceScore( rawScore );

            clampedMap[Number( rawId )] = clamped;
            batchRequest[rawId] = clamped;
        }

        flashcards.value = flashcards.value.map( card => {
            const nextScore = clampedMap[card.id];

            return nextScore !== undefined
                ? {
                    ...card,
                    'score': nextScore,
                    'updatedAt': now
                }
                : card;
        } );
        subjectPot.value = subjectPot.value.map( card => {
            const nextScore = clampedMap[card.id];

            return nextScore !== undefined
                ? {
                    ...card,
                    'score': nextScore,
                    'updatedAt': now
                }
                : card;
        } );

        if ( isBackendless ) {
            if ( subjectPot.value.length > 0 ) {
                const bySubtopic = new Map<number, ModelFlashcard[]>();

                for ( const card of subjectPot.value ) {
                    const group = bySubtopic.get( card.subtopicId ) ?? [];

                    group.push( {
                        'id': card.id,
                        'name': card.name,
                        'content': card.content,
                        'completionCount': card.completionCount,
                        'score': card.score,
                        'updatedAt': card.updatedAt
                    } );
                    bySubtopic.set( card.subtopicId, group );
                }

                for ( const [
                    stId,
                    cards
                ] of bySubtopic.entries() ) {
                    writeLocal( storageKey( stId, null ), cards );
                }
            } else {
                writeLocal( storageKey( subtopicId, chatId ), flashcards.value );
            }

            return;
        }

        if ( Object.keys( batchRequest ).length === 0 ) {
            return;
        }

        try {
            await request.post( '/flashcards/scores', JSON.stringify( batchRequest ) );
        } catch { /* non-blocking */ }
    };

    const markFlashcardCompleted = async (
        flashcardId: number,
        subtopicId: number | null,
        chatId: number | null
    ): Promise<void> => {
        const now = new Date().toISOString();

        flashcards.value = flashcards.value.map( c => {
            return c.id === flashcardId
                ? {
                    ...c,
                    'completionCount': c.completionCount + 1,
                    'updatedAt': now
                }
                : c;
        } );
        subjectPot.value = subjectPot.value.map( c => {
            return c.id === flashcardId
                ? {
                    ...c,
                    'completionCount': c.completionCount + 1,
                    'updatedAt': now
                }
                : c;
        } );

        if ( isBackendless ) {
            if ( subjectPot.value.length > 0 ) {
                const target = subjectPot.value.find( c => c.id === flashcardId );

                if ( target ) {
                    const stCards = subjectPot.value
                        .filter( c => c.subtopicId === target.subtopicId )
                        .map( c => ( {
                            'id': c.id,
                            'name': c.name,
                            'content': c.content,
                            'completionCount': c.completionCount,
                            'score': c.score,
                            'updatedAt': c.updatedAt
                        } ) );

                    writeLocal( storageKey( target.subtopicId, null ), stCards );
                }
            } else {
                writeLocal( storageKey( subtopicId, chatId ), flashcards.value );
            }

            return;
        }

        try {
            await request.patch( `/flashcards/complete/${ flashcardId }`, '{}' );
        } catch { /* non-blocking */ }
    };

    return {
        flashcards,
        subjectPot,
        loading,
        generating,
        error,
        loadFlashcards,
        loadSubjectFlashcardPot,
        generateAndSaveFlashcards,
        updateFlashcardScores,
        markFlashcardCompleted
    };
};