import type {
    FlashcardEvaluationResult,
    FlashcardPromptContext
} from '@/ts/types/flashcard-generation';
import type {
    ModelCreateFlashcardRequest,
    ModelFlashcard
} from '@/ts/types/api';

export const FLASHCARD_GENERATION_SYSTEM_PROMPT = `Create active-recall study flashcards as ONLY valid JSON:
{"flashcards":[{"name":"<3-100 ASCII chars title>","content":"<1-3 sentence active-recall question>"}]}
Generate 3 to 6 distinct cards without repeating existing titles or giving away answers.`;

export const FLASHCARD_EVALUATION_SYSTEM_PROMPT = `Grade a student's flashcard answer as ONLY valid JSON:
{"correct":true,"feedback":"<1 concise sentence>"}
Set "correct": true if the student captures the core concept, false otherwise.`;

const stripJsonFences = ( raw: string ): string => {
    return raw.trim().replace( /^```(?:json)?\s*|\s*```$/gi, '' )
        .trim();
};

const toAsciiTitle = ( raw: string ): string => {
    return raw.replace( /[^\x20-\x7E]/g, '' ).replace( /\s+/g, ' ' )
        .trim()
        .slice( 0, 100 )
        .trim();
};

export const buildFlashcardUserPrompt = ( ctx: FlashcardPromptContext ): string => {
    const count = Math.max( 1, Math.min( 8, ctx.count ?? 4 ) );
    const subjectName = ctx.subjectName?.trim();
    const topicName = ctx.topicName.trim() || 'Study Topic';
    const sections: string[] = [];

    if ( subjectName ) {
        sections.push( `Subject: ${ subjectName }` );
    }

    if ( !subjectName || subjectName.toLowerCase() !== topicName.toLowerCase() ) {
        sections.push( `Topic: ${ topicName }` );
    }

    sections.push( `Count: ${ count }` );

    if ( ctx.assetNames.length > 0 ) {
        sections.push( `Materials: ${ ctx.assetNames.join( ', ' ) }` );
    }

    if ( ctx.existingNames && ctx.existingNames.length > 0 ) {
        sections.push( `Do not repeat: ${ ctx.existingNames.join( ', ' ) }` );
    }

    return sections.join( '\n' );
};

export const parseGeneratedFlashcards = ( rawText: string ): ModelCreateFlashcardRequest[] => {
    let parsed: unknown;

    try {
        parsed = JSON.parse( stripJsonFences( rawText ) );
    } catch {
        throw new Error( 'AI returned invalid JSON while generating flashcards.' );
    }

    const record = parsed as Record<string, unknown>;
    const rawList = Array.isArray( parsed ) ? parsed : Array.isArray( record?.flashcards ) ? record.flashcards : [];
    const seen = new Set<string>();
    const cards: ModelCreateFlashcardRequest[] = [];

    for ( const entry of rawList ) {
        if ( !entry || typeof entry !== 'object' ) {
            continue;
        }

        const item = entry as Record<string, unknown>;
        const name = typeof item.name === 'string' ? toAsciiTitle( item.name ) : '';
        const content = typeof item.content === 'string' ? item.content.replace( /\s+/g, ' ' ).trim() : '';
        const key = name.toLowerCase();

        if ( name.length >= 3 && content.length >= 8 && !seen.has( key ) ) {
            seen.add( key );
            cards.push( {
                name,
                content
            } );
        }
    }

    if ( cards.length === 0 ) {
        throw new Error( 'AI returned no valid flashcards.' );
    }

    return cards.slice( 0, 10 );
};

export const buildFlashcardEvaluationUserPrompt = ( card: ModelFlashcard, userAnswer: string ): string => {
    return `Concept: ${ card.name }\nQuestion: ${ card.content }\nAnswer: ${ userAnswer.trim() }`;
};

export const parseFlashcardEvaluation = ( rawText: string ): FlashcardEvaluationResult | null => {
    try {
        const parsed = JSON.parse( stripJsonFences( rawText ) ) as Record<string, unknown>;

        if ( typeof parsed.correct === 'boolean' ) {
            const fallback = parsed.correct
                ? 'Correct! Moving to the next card...'
                : 'Not quite. Ask the AI below about this question, then click Next Card when ready.';

            return {
                'correct': parsed.correct,
                'feedback': typeof parsed.feedback === 'string' && parsed.feedback.trim()
                    ? parsed.feedback.trim()
                    : fallback
            };
        }
    } catch {
        return null;
    }

    return null;
};