export interface FlashcardIlpInput {
    'flashcards': number[];
    'subtopics': number[];
    'subtopicOf': Record<number, number>;
    'importance': Record<number, number>;
    'batchSize'?: number;
    'capPerSubtopic'?: Record<number, number> | null;
    'lambdaCap'?: number;
}

export interface FlashcardIlpResult {
    'selectedCardIds': number[];
    'slacks': Record<number, number>;
    'objectiveValue': number;
    'runtimeMs': number;
}

interface MarginalCandidate {
    'cardId': number;
    'subtopicId': number;
    'marginalValue': number;
    'rawImportance': number;
}

const MIN_IMPORTANCE = 0.05;
const MAX_IMPORTANCE = 1.0;
const DEFAULT_IMPORTANCE = 0.65;
const RETENTION_GAMMA = 0.05;
const RIGHT_DELTA = 0.25;
const WRONG_DELTA = 0.30;

const roundScore = ( value: number ): number => {
    return Math.round( value * 10000 ) / 10000;
};

export const clampImportanceScore = ( value: number ): number => {
    return roundScore( Math.min( MAX_IMPORTANCE, Math.max( MIN_IMPORTANCE, value ) ) );
};

export const normalizeImportanceScore = ( rawScore: number | undefined | null ): number => {
    if ( typeof rawScore !== 'number' || !Number.isFinite( rawScore ) || rawScore <= 0 ) {
        return DEFAULT_IMPORTANCE;
    }

    return clampImportanceScore( rawScore );
};

export const solveFlashcardsIlp = ( input: FlashcardIlpInput ): FlashcardIlpResult => {
    const startTime = performance.now();
    const batchSize = input.batchSize ?? 4;
    const lambdaCap = input.lambdaCap ?? 0.25;
    const kEff = Math.min( Math.max( 0, batchSize ), input.flashcards.length );
    const slacks: Record<number, number> = {};

    for ( const s of input.subtopics ) {
        slacks[s] = 0;
    }

    if ( kEff === 0 ) {
        return {
            'selectedCardIds': [],
            slacks,
            'objectiveValue': 0,
            'runtimeMs': performance.now() - startTime
        };
    }

    const defaultCap = input.subtopics.length <= 1
        ? kEff
        : Math.max( 1, Math.floor( ( kEff + 1 ) / 2 ) );
    const caps: Record<number, number> = {};

    for ( const s of input.subtopics ) {
        caps[s] = input.capPerSubtopic?.[s] ?? defaultCap;
    }

    const cardsBySubtopic = new Map<number, number[]>();

    for ( const s of input.subtopics ) {
        cardsBySubtopic.set( s, [] );
    }

    for ( const cardId of input.flashcards ) {
        const subtopicId = input.subtopicOf[cardId];
        const bucket = cardsBySubtopic.get( subtopicId );

        if ( bucket ) {
            bucket.push( cardId );
        } else {
            cardsBySubtopic.set( subtopicId, [ cardId ] );
        }
    }

    const candidates: MarginalCandidate[] = [];

    for ( const [
        subtopicId,
        cardIds
    ] of cardsBySubtopic.entries() ) {
        const cap = caps[subtopicId] ?? defaultCap;
        const sortedCards = [ ...cardIds ].sort( ( a, b ) => {
            const diff = ( input.importance[b] ?? 0 ) - ( input.importance[a] ?? 0 );

            return diff !== 0 ? diff : a - b;
        } );

        sortedCards.forEach( ( cardId, rankIdx ) => {
            const rawImportance = input.importance[cardId] ?? 0;
            const penalty = rankIdx + 1 > cap ? lambdaCap : 0;

            candidates.push( {
                cardId,
                subtopicId,
                'marginalValue': rawImportance - penalty,
                rawImportance
            } );
        } );
    }

    candidates.sort( ( a, b ) => {
        const diff = b.marginalValue - a.marginalValue;

        if ( Math.abs( diff ) > 1e-12 ) {
            return diff;
        }

        const impDiff = b.rawImportance - a.rawImportance;

        return impDiff !== 0 ? impDiff : a.cardId - b.cardId;
    } );

    const chosen = candidates
        .filter( item => item.marginalValue > 0 )
        .slice( 0, kEff );
    const selectedSet = new Set( chosen.map( item => item.cardId ) );
    const selectedCardIds = input.flashcards.filter( cardId => selectedSet.has( cardId ) );
    const selectedCountBySubtopic: Record<number, number> = {};

    for ( const item of chosen ) {
        selectedCountBySubtopic[item.subtopicId] = ( selectedCountBySubtopic[item.subtopicId] ?? 0 ) + 1;
    }

    let objectiveValue = 0;

    for ( const item of chosen ) {
        objectiveValue += item.rawImportance;
    }

    for ( const s of input.subtopics ) {
        const cap = caps[s] ?? defaultCap;
        const count = selectedCountBySubtopic[s] ?? 0;
        const slack = Math.max( 0, count - cap );

        slacks[s] = slack;
        objectiveValue -= lambdaCap * slack;
    }

    return {
        selectedCardIds,
        slacks,
        'objectiveValue': roundScore( objectiveValue ),
        'runtimeMs': performance.now() - startTime
    };
};

export const computeNextImportanceScores = ( options: {
    'flashcards': number[];
    'selectedCardIds': number[];
    'importance': Record<number, number>;
    'answeredCorrectly': Record<number, boolean>;
} ): Record<number, number> => {
    const selectedSet = new Set( options.selectedCardIds );
    const updated: Record<number, number> = {};

    for ( const cardId of options.flashcards ) {
        const current = normalizeImportanceScore( options.importance[cardId] );

        if ( !selectedSet.has( cardId ) ) {
            updated[cardId] = clampImportanceScore( current + RETENTION_GAMMA );
        } else if ( options.answeredCorrectly[cardId] ) {
            updated[cardId] = clampImportanceScore( current - RIGHT_DELTA );
        } else {
            updated[cardId] = clampImportanceScore( current + WRONG_DELTA );
        }
    }

    return updated;
};