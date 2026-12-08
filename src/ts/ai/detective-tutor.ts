import type {
    DetectiveHistoryTurn,
    DetectiveReplyKind,
    DetectiveTextLength
} from '@/ts/prompts/detective';

export interface DetectiveAssetContext {
    'name': string;
    'mediaType': string;
    'isFocused': boolean;
}

export interface DetectiveTutorRequest { 
    'taskPrompt': string;
    'userInput': string;
    'kind': DetectiveReplyKind;
    'clueNumber': number;
    'textLength': DetectiveTextLength;
    'onlyFromSource': boolean;
    'assets': DetectiveAssetContext[];
    'history': DetectiveHistoryTurn[];
}

export const isDetectiveMockEnabled = (): boolean => {
    if ( import.meta.env.VITE_MOCK_AI === 'true' || import.meta.env.VITE_BACKENDLESS === 'true' ) {
        return true;
    }

    const hasProxyUrl = Boolean( import.meta.env.VITE_AI_API_URL );
    const hasAnthropicKey = Boolean( import.meta.env.VITE_ANTHROPIC_API_KEY );

    return !hasProxyUrl && !hasAnthropicKey;
};

const buildDetectiveSystemPrompt = ( req: DetectiveTutorRequest ): string => {
    const assetSummary = req.assets.length > 0
        ? req.assets.map( a => `${ a.name } (${ a.mediaType }${ a.isFocused ? ', focused' : '' })` ).join( ', ' )
        : 'None';
    const sourceRule = req.onlyFromSource
        ? 'Strictly rely only on the provided materials and prior chat context; do not invent outside facts.'
        : 'Use provided materials first and explain concepts clearly when helpful.';
    const lengthRule = req.textLength === 'short'
        ? 'Keep the response concise (1-2 short paragraphs).'
        : req.textLength === 'long'
            ? 'Provide a thorough, well-structured investigation response.'
            : 'Keep the response balanced and clear (2 concise paragraphs).';

    return [
        'You are the Detective Mode tutor in StudyPhoenix.',
        'Guide the student step by step like a detective investigating a case rather than dumping the full answer immediately.',
        `Case / Task: ${ req.taskPrompt || 'Detective Investigation' }.`,
        `Available materials: ${ assetSummary }.`,
        `Current reply mode: ${ req.kind } (clue #${ req.clueNumber }).`,
        sourceRule,
        lengthRule
    ].join( '\n' );
};

const formatByLength = ( shortText: string, mediumText: string, longText: string, len: DetectiveTextLength ): string => {
    if ( len === 'short' ) {
        return shortText;
    }

    if ( len === 'long' ) {
        return longText;
    }

    return mediumText;
};

const createMockDetectiveReply = ( req: DetectiveTutorRequest ): string => {
    const focusAsset = req.assets.find( a => a.isFocused ) ?? req.assets[0];
    const sourceNote = focusAsset
        ? `Check "${ focusAsset.name }" for a relevant clue.`
        : req.onlyFromSource
            ? 'No source material is attached right now, so stick to what we have established.'
            : 'Look closely at the given premises and conditions.';

    if ( req.kind === 'hint' ) {
        return formatByLength(
            `Hint #${ req.clueNumber }: ${ sourceNote } What pattern stands out first?`,
            `Hint #${ req.clueNumber } on "${ req.taskPrompt || 'the case' }": ${ sourceNote } Test one small assumption before jumping ahead.`,
            `Hint #${ req.clueNumber } for "${ req.taskPrompt || 'the case' }": ${ sourceNote }\n\nBreak the problem into smaller evidence pieces, verify which condition constrains the next step, and tell me what hypothesis you form from it.`,
            req.textLength
        );
    }

    if ( req.kind === 'check' ) {
        return formatByLength(
            `Hypothesis check: "${ req.userInput }" — which evidence supports this claim?`,
            `Let's test your hypothesis: "${ req.userInput }". Identify the exact step or rule that proves or challenges it, then state your next conclusion.`,
            `Hypothesis evaluation for "${ req.userInput }":\n\n1. Check what evidence directly supports this step.\n2. Watch out for unstated assumptions or edge cases.\n3. Share how you would verify it or ask for Clue #${ Math.max( 1, req.clueNumber ) } if you get stuck.`,
            req.textLength
        );
    }

    return formatByLength(
        `Regarding "${ req.userInput }": ${ sourceNote } What do you suspect happens next?`,
        `Investigating "${ req.userInput }": ${ sourceNote } What clue or relationship do you notice first, and how would you test it?`,
        `Investigating "${ req.userInput }" in "${ req.taskPrompt || 'Detective Mode' }":\n\n${ sourceNote }\n\nInstead of giving away the final answer right away, tell me what you already observe and what single question would narrow down the next step.`,
        req.textLength
    );
};

const callRemoteDetectiveApi = async (
    systemPrompt: string,
    messages: DetectiveHistoryTurn[]
): Promise<string> => {
    const proxyUrl = import.meta.env.VITE_AI_API_URL as string | undefined;
    const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;

    if ( proxyUrl ) {
        const res = await fetch( proxyUrl, {
            'method': 'POST',
            'headers': {
                'Content-Type': 'application/json',
                ...apiKey
                    ? {
                        'x-api-key': apiKey
                    }
                    : {}
            },
            'body': JSON.stringify( {
                'system': systemPrompt,
                'messages': messages
            } )
        } );

        if ( !res.ok ) {
            throw new Error( `AI proxy request failed (${ res.status })` );
        }

        const data = await res.json() as {
            'reply'?: string;
            'content'?: Array<{
                'text'?: string
            }>
        };
        const text = data.reply ?? data.content?.[0]?.text;

        if ( !text ) {
            throw new Error( 'Empty AI response from proxy' );
        }

        return text;
    }

    const res = await fetch( 'https://api.anthropic.com/v1/messages', {
        'method': 'POST',
        'headers': {
            'Content-Type': 'application/json',
            'x-api-key': apiKey!,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
        },
        'body': JSON.stringify( {
            'model': 'claude-sonnet-4-20250514',
            'max_tokens': 1024,
            'system': systemPrompt,
            'messages': messages
        } )
    } );

    if ( !res.ok ) {
        throw new Error( `Anthropic request failed (${ res.status })` );
    }

    const data = await res.json() as {
        'content'?: Array<{
            'text'?: string
        }>
    };
    const text = data.content?.[0]?.text;

    if ( !text ) {
        throw new Error( 'Empty response from Anthropic API' );
    }

    return text;
};

export const askDetectiveTutor = async ( req: DetectiveTutorRequest ): Promise<string> => {
    if ( isDetectiveMockEnabled() ) {
        return createMockDetectiveReply( req );
    }

    const systemPrompt = buildDetectiveSystemPrompt( req );
    const messages: DetectiveHistoryTurn[] = [
        ...req.history,
        {
            'role': 'user',
            'content': req.userInput
        }
    ];

    return callRemoteDetectiveApi( systemPrompt, messages );
};