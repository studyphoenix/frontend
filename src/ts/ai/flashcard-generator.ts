import {
    FLASHCARD_EVALUATION_SYSTEM_PROMPT,
    FLASHCARD_GENERATION_SYSTEM_PROMPT,
    buildFlashcardEvaluationUserPrompt,
    buildFlashcardUserPrompt,
    parseFlashcardEvaluation,
    parseGeneratedFlashcards
} from '@/ts/prompts/flashcard-generation';
import type {
    FlashcardEvaluationResult,
    FlashcardPromptContext
} from '@/ts/types/flashcard-generation';
import type {
    ModelAsset,
    ModelCreateFlashcardRequest,
    ModelFlashcard
} from '@/ts/types/api';
import {
    callLlm,
    isLlmMockEnabled
} from '@/ts/ai/llm-client';
import {
    loadAssetContentBlocks
} from '@/ts/ai/asset-context';
import {
    prependAssetBlocks
} from '@/ts/ai/asset-payload';

const STOP_WORDS = new Set( [
    'the',
    'and',
    'for',
    'are',
    'with',
    'that',
    'this',
    'from',
    'what',
    'how',
    'why',
    'when',
    'where',
    'which',
    'into',
    'does',
    'define',
    'explain',
    'write',
    'describe',
    'between',
    'terms',
    'valid',
    'given',
    'using'
] );

const generateMockFlashcards = ( ctx: FlashcardPromptContext ): ModelCreateFlashcardRequest[] => {
    const clean = ctx.topicName.replace( /[^\x20-\x7E]/g, '' ).replace( /\s+/g, ' ' )
        .trim()
        .slice( 0, 100 );
    const topic = clean.length >= 3 ? clean : 'Core Concept';
    const subjectNote = ctx.subjectName?.trim() ? ` in ${ ctx.subjectName.trim() }` : '';
    const material = ctx.assetNames.length > 0 ? ` (${ ctx.assetNames[0] })` : '';
    const existing = new Set( ( ctx.existingNames ?? [] ).map( n => n.trim().toLowerCase() ) );
    const base: ModelCreateFlashcardRequest[] = [
        {
            'name': `${ topic }: Core Definition`,
            'content': `How is ${ topic }${ subjectNote } formally defined, and what problem does it solve${ material }?`
        },
        {
            'name': `${ topic }: Key Properties`,
            'content': `What are the main properties or assumptions required for ${ topic }${ subjectNote } to hold?`
        },
        {
            'name': `${ topic }: Practical Application`,
            'content': `Walk through a concrete example showing how ${ topic }${ subjectNote } is applied.`
        },
        {
            'name': `${ topic }: Edge Cases & Pitfalls`,
            'content': `What common misconceptions or edge cases arise when working with ${ topic }${ subjectNote }?`
        }
    ];
    const fresh = base.filter( c => !existing.has( c.name.toLowerCase() ) );

    if ( fresh.length > 0 ) {
        return fresh.slice( 0, ctx.count ?? 4 );
    }

    const setNum = Math.floor( existing.size / 4 ) + 2;

    return [
        {
            'name': `${ topic }: Synthesis Set ${ setNum }`,
            'content': `Compare two core methods or results within ${ topic }${ subjectNote } and explain when each applies.`
        },
        {
            'name': `${ topic }: Derivation Check ${ setNum }`,
            'content': `Outline the key steps needed to derive the main result in ${ topic }${ subjectNote }.`
        }
    ];
};

export const generateFlashcards = async (
    ctx: FlashcardPromptContext
): Promise<ModelCreateFlashcardRequest[]> => {
    if ( isLlmMockEnabled() ) {
        return generateMockFlashcards( ctx );
    }

    const assetBlocks = await loadAssetContentBlocks( ctx.assets ?? [] );
    const messages = prependAssetBlocks( [ {
        'role': 'user',
        'content': buildFlashcardUserPrompt( ctx )
    } ], assetBlocks );
    const raw = await callLlm( FLASHCARD_GENERATION_SYSTEM_PROMPT, messages );

    return parseGeneratedFlashcards( raw );
};

const evaluateLocally = ( card: ModelFlashcard, answer: string ): FlashcardEvaluationResult => {
    const normalized = answer.trim().toLowerCase();
    const keywords = Array.from( new Set(
        `${ card.name } ${ card.content }`
            .toLowerCase()
            .replace( /[^a-z0-9|()=+\-*/^ ]+/g, ' ' )
            .split( /\s+/ )
            .filter( w => w.length >= 3 && !STOP_WORDS.has( w ) )
    ) );
    const matches = keywords.filter( kw => normalized.includes( kw ) ).length;
    const words = normalized.split( /\s+/ ).length;
    const correct = matches >= 2 || ( matches >= 1 && words >= 4 );

    return {
        correct,
        'feedback': correct
            ? 'Correct! Moving to the next card...'
            : 'Not quite. Ask the AI below about this question, then click Next Card when ready.'
    };
};

export const evaluateFlashcardAnswer = async (
    card: ModelFlashcard,
    rawAnswer: string,
    assets: ModelAsset[] = []
): Promise<FlashcardEvaluationResult> => {
    const trimmed = rawAnswer.trim();

    if ( trimmed.length < 3 ) {
        return {
            'correct': false,
            'feedback': 'Please enter a more complete explanation before checking your answer.'
        };
    }

    if ( isLlmMockEnabled() ) {
        return evaluateLocally( card, trimmed );
    }

    try {
        const assetBlocks = await loadAssetContentBlocks( assets );
        const messages = prependAssetBlocks( [ {
            'role': 'user',
            'content': buildFlashcardEvaluationUserPrompt( card, trimmed )
        } ], assetBlocks );
        const raw = await callLlm( FLASHCARD_EVALUATION_SYSTEM_PROMPT, messages, 256 );
        const parsed = parseFlashcardEvaluation( raw );

        if ( parsed ) {
            return parsed;
        }
    } catch { /* fall back to local check */ }

    return evaluateLocally( card, trimmed );
};