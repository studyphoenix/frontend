import type {
    ControllerBatchUpdateScoreRequest,
    ControllerCreatedResponse,
    ModelFlashcard,
    ModelSubtopic,
    ModelUpdateFlashcardRequest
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

interface SubtopicWithFlashcards extends ModelSubtopic {
    'flashcards'?: ModelFlashcard[];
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
            if ( subtopicId && subtopicId > 0 ) {
                const subRes = await request.get( `/subtopics/get/${ subtopicId }` );

                if ( subRes.ok ) {
                    const subCards = asFlashcards( ( await subRes.json() as SubtopicWithFlashcards ).flashcards );

                    if ( subCards.length > 0 ) {
                        flashcards.value = subCards.map( card => ( {
                            ...card,
                            'score': normalizeImportanceScore( card.score )
                        } ) );

                        return flashcards.value;
                    }
                }
            }

            const res = await request.get( '/flashcards/search' );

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
            const list = collectUniqueSubtopics( createSampleSubtopics() );

            return list;
        }

        const res = await request.get( `/subjects/techtree/get/${ subjectId }` );

        if ( !res.ok ) {
            throw new Error( `Failed to load subject subtopics (${ res.status })` );
        }

        const raw = await res.json();
        const list = collectUniqueSubtopics( Array.isArray( raw ) ? raw : [] );

        return list;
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

            const results = await Promise.all( subtopicsList.map( async st => {
                const subRes = await request.get( `/subtopics/get/${ st.id }` );

                if ( !subRes.ok ) {
                    return [];
                }

                const detail = await subRes.json() as SubtopicWithFlashcards;

                return asFlashcards( detail.flashcards ).map( card => ( {
                    ...card,
                    'score': normalizeImportanceScore( card.score ),
                    'subtopicId': st.id,
                    'subtopicName': st.name
                } ) );
            } ) );

            for ( const group of results ) {
                for ( const card of group ) {
                    if ( !seenCardIds.has( card.id ) ) {
                        seenCardIds.add( card.id );
                        pot.push( card );
                    }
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
        'count'?: number;
    } ): Promise<ModelFlashcard[]> => {
        error.value = null;
        generating.value = true;

        try {
            const drafts = await generateFlashcards( {
                'topicName': options.topicName,
                'assetNames': options.assetNames,
                'existingNames': flashcards.value.map( c => c.name ),
                'count': options.count ?? 4
            } );

            if ( isBackendless ) {
                const now = new Date().toISOString();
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

            const createdIds: number[] = [];

            for ( const draft of drafts ) {
                const res = await request.put( '/flashcards/create', JSON.stringify( draft ) );

                if ( !res.ok ) {
                    throw new Error( `Failed to save flashcard "${ draft.name }" (${ res.status })` );
                }

                createdIds.push( ( await res.json() as ControllerCreatedResponse ).id );
            }

            if ( options.subtopicId && options.subtopicId > 0 && createdIds.length > 0 ) {
                try {
                    await request.patch(
                        `/subtopics/associate/flashcards/${ options.subtopicId }`,
                        JSON.stringify( createdIds )
                    );
                } catch { /* optional association */ }
            }

            return await loadFlashcards( options.subtopicId, options.chatId );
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

        await Promise.all( Object.entries( batchRequest ).map( async ( [
            rawId,
            score
        ] ) => {
            const payload: ModelUpdateFlashcardRequest = {
                score
            };

            try {
                await request.patch( `/flashcards/update/${ rawId }`, JSON.stringify( payload ) );
            } catch { /* non-blocking */ }
        } ) );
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
