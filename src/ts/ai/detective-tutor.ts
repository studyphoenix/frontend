import {
    DETECTIVE_SYSTEM_PROMPT,
    buildDetectiveUserPrompt,
    type DetectivePromptInput
} from '@/ts/prompts/detective';
import {
    isMockAiEnabled
} from '@/ts/ai/techtree-generator';

const extractText = ( data: unknown ): string => {
    if ( !data || typeof data !== 'object' ) {
        throw new Error( 'Empty response from AI service.' );
    }

    const record = data as Record<string, unknown>;

    if ( typeof record.text === 'string' ) {
        return record.text;
    }

    if ( Array.isArray( record.content ) ) {
        const block = record.content.find(
            item => item && typeof item === 'object' && ( item as Record<string, unknown> ).type === 'text'
        ) as Record<string, unknown> | undefined;

        if ( block && typeof block.text === 'string' ) {
            return block.text;
        }
    }

    if ( Array.isArray( record.choices ) && record.choices[0] && typeof record.choices[0] === 'object' ) {
        const msg = ( record.choices[0] as Record<string, unknown> ).message;

        if ( msg && typeof msg === 'object' && typeof ( msg as Record<string, unknown> ).content === 'string' ) {
            return ( msg as Record<string, unknown> ).content as string;
        }
    }

    throw new Error( 'AI response did not contain text.' );
};

const callLlm = async ( systemPrompt: string, userPrompt: string ): Promise<string> => {
    const proxyUrl = import.meta.env.VITE_AI_API_URL as string | undefined;

    if ( proxyUrl ) {
        const res = await fetch( proxyUrl, {
            'method': 'POST',
            'credentials': 'include',
            'headers': {
                'Content-Type': 'application/json'
            },
            'body': JSON.stringify( {
                'system': systemPrompt,
                'prompt': userPrompt
            } )
        } );

        if ( !res.ok ) {
            throw new Error( `AI proxy request failed (${ res.status }).` );
        }

        return extractText( await res.json() );
    }

    const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;

    if ( !apiKey ) {
        throw new Error( 'No AI endpoint or API key configured.' );
    }

    const model = ( import.meta.env.VITE_ANTHROPIC_MODEL as string | undefined ) || 'claude-sonnet-4-5-20250929';
    const res = await fetch( 'https://api.anthropic.com/v1/messages', {
        'method': 'POST',
        'headers': {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
        },
        'body': JSON.stringify( {
            model,
            'max_tokens': 512,
            'system': systemPrompt,
            'messages': [ {
                'role': 'user',
                'content': userPrompt
            } ]
        } )
    } );

    if ( !res.ok ) {
        throw new Error( `Anthropic API request failed (${ res.status }).` );
    }

    return extractText( await res.json() );
};

const getMockDetectiveReply = ( input: DetectivePromptInput ): string => {
    const shortTask = input.taskPrompt.trim().slice( 0, 70 ) || 'this problem';
    const focusedAsset = input.assets?.find( asset => asset.isFocused ) ?? input.assets?.[0];
    const sourceHint = focusedAsset
        ? ` Check "${ focusedAsset.name }" first`
        : '';

    if ( input.onlyFromSource && !focusedAsset ) {
        return 'No source asset is attached right now, and "only from source" is enabled. Select an asset on the right first so we can check what is in the source.';
    }

    let baseReply: string;

    if ( input.kind === 'hint' ) {
        baseReply = `Clue #${ input.clueNumber } for "${ shortTask }":${ sourceHint } Which given definitions or conditions fit right here, and what is the smallest step you can test next?`;
    } else if ( input.kind === 'check' ) {
        baseReply = `Looking at "${ input.userInput.trim() }":${ sourceHint } Which assumption does that step rely on, and could there be a case where it does not apply?`;
    } else {
        baseReply = `Interesting angle with "${ input.userInput.trim() }".${ sourceHint } Why do you think it connects to "${ shortTask }", and what evidence supports your idea?`;
    }

    if ( input.textLength === 'long' ) {
        return `${ baseReply } Break the problem into: (1) what is known, (2) which rule or formula links it to the goal, and (3) what your own next step would be.`;
    }

    return baseReply;
};

export const askDetectiveTutor = async ( input: DetectivePromptInput ): Promise<string> => {
    if ( isMockAiEnabled() ) {
        return getMockDetectiveReply( input );
    }

    const userPrompt = buildDetectiveUserPrompt( input );

    return await callLlm( DETECTIVE_SYSTEM_PROMPT, userPrompt );
};