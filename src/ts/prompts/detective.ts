export type DetectiveReplyKind = 'hint' | 'check' | 'question';

export type DetectiveTextLength = 'short' | 'medium' | 'long';

export interface DetectiveHistoryTurn {
    'role': 'user' | 'assistant';
    'content': string;
}

export interface DetectiveAssetContext {
    'name': string;
    'mediaType': string;
    'isFocused'?: boolean;
}

export interface DetectivePromptInput {
    'taskPrompt': string;
    'userInput': string;
    'kind': DetectiveReplyKind;
    'clueNumber': number;
    'textLength': DetectiveTextLength;
    'onlyFromSource': boolean;
    'assets'?: DetectiveAssetContext[];
    'history'?: DetectiveHistoryTurn[];
}

export const DETECTIVE_SYSTEM_PROMPT = [
    'You are a Socratic Detective Tutor for university students.',
    'Guide the student step-by-step with targeted questions, small clues, and critical checks.',
    'NEVER reveal the complete final solution directly unless the student has already derived it and asks for confirmation.',
    'Adapt your response length strictly to the requested text length setting.',
    'If "onlyFromSource" is enabled, rely exclusively on the attached source materials and clearly say when information is missing from them.'
].join( ' ' );

const LENGTH_INSTRUCTIONS: Record<DetectiveTextLength, string> = {
    'short': 'Keep your reply very concise (1-2 sentences, max ~40 words) ending with one focused question.',
    'medium': 'Keep your reply moderate (one short paragraph, ~60-100 words) with one clear hint and a follow-up question.',
    'long': 'Give a detailed guided breakdown (~120-180 words) explaining the reasoning structure without giving away the final answer.'
};

export const buildDetectiveUserPrompt = ( input: DetectivePromptInput ): string => {
    const sections: string[] = [
        `Topic / Task: ${ input.taskPrompt.trim() || 'General study session' }`,
        `Interaction mode: ${ input.kind } (Clue step #${ input.clueNumber })`,
        `Length rule: ${ LENGTH_INSTRUCTIONS[input.textLength] }`
    ];

    if ( input.assets && input.assets.length > 0 ) {
        const assetLines = input.assets.map( asset =>
            `- ${ asset.name } (${ asset.mediaType })${ asset.isFocused ? ' [currently open in viewer]' : '' }`
        );

        sections.push( `Attached study assets:\n${ assetLines.join( '\n' ) }` );
    }

    if ( input.onlyFromSource ) {
        sections.push(
            'Constraint (onlyFromSource = true): Base hints strictly on the attached assets above. If the answer cannot be inferred from them, state that clearly.'
        );
    }

    if ( input.history && input.history.length > 0 ) {
        const recent = input.history
            .slice( -8 )
            .map( turn => `${ turn.role === 'user' ? 'Student' : 'Detective Tutor' }: ${ turn.content }` )
            .join( '\n' );

        sections.push( `Recent conversation:\n${ recent }` );
    }

    sections.push( `Latest student message:\n${ input.userInput.trim() }` );

    return sections.join( '\n\n' );
};