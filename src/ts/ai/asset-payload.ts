import type {
    LlmContentBlock,
    LlmImageMediaType,
    LlmMessage,
    LlmTextBlock
} from '../types/ai.d.ts';
import {
    isTextPreviewableMediaType,
    normalizeMediaType
} from '../util/media-types.ts';
import type {
    ModelAsset
} from '../types/api.d.ts';

export const MAX_TEXT_ASSET_CHARS = 30000;

export const MAX_TOTAL_TEXT_CHARS = 80000;

export const MAX_BINARY_ASSET_BYTES = 10 * 1024 * 1024;

export const MAX_TOTAL_BINARY_BYTES = 20 * 1024 * 1024;

export interface AssetEncodingBudget {
    'remainingTextChars': number;
    'remainingBinaryBytes': number;
}

export const createAssetEncodingBudget = (): AssetEncodingBudget => ( {
    'remainingTextChars': MAX_TOTAL_TEXT_CHARS,
    'remainingBinaryBytes': MAX_TOTAL_BINARY_BYTES
} );

const IMAGE_MEDIA_TYPES: Record<string, LlmImageMediaType> = {
    'image/jpeg': 'image/jpeg',
    'image/jpg': 'image/jpeg',
    'image/png': 'image/png',
    'image/gif': 'image/gif',
    'image/webp': 'image/webp'
};

export const arrayBufferToBase64 = ( buffer: ArrayBuffer ): string => {
    const bytes = new Uint8Array( buffer );
    const chunkSize = 0x2000;

    let binary = '';

    for ( let i = 0; i < bytes.length; i += chunkSize ) {
        const chunk = bytes.subarray( i, i + chunkSize );

        binary += String.fromCharCode( ...chunk );
    }

    return btoa( binary );
};

export const buildAssetFallbackBlock = ( asset: ModelAsset, reason: string ): LlmTextBlock => ( {
    'type': 'text',
    'text': `[Attached material "${ asset.name }" (${ asset.mediaType || 'unknown' }) could not be sent inline: ${ reason }]`
} );

export const isTextAssetMediaType = ( mediaType: string ): boolean => {
    const normalized = normalizeMediaType( mediaType );

    return isTextPreviewableMediaType( normalized ) || normalized === 'image/svg+xml';
};

export const encodeAssetResponse = async (
    asset: ModelAsset,
    res: Response,
    budget: AssetEncodingBudget = createAssetEncodingBudget()
): Promise<LlmContentBlock[]> => {
    if ( !res.ok ) {
        return [ buildAssetFallbackBlock( asset, `download failed with HTTP ${ res.status }` ) ];
    }

    const normalized = normalizeMediaType( asset.mediaType );

    if ( isTextAssetMediaType( normalized ) ) {
        if ( budget.remainingTextChars <= 0 ) {
            return [ buildAssetFallbackBlock( asset, 'total text budget exceeded' ) ];
        }

        const rawText = await res.text();
        const limit = Math.min( MAX_TEXT_ASSET_CHARS, budget.remainingTextChars );
        const truncated = rawText.length > limit;
        const body = truncated
            ? `${ rawText.slice( 0, limit ) }\n\n... [truncated]`
            : rawText;

        budget.remainingTextChars = Math.max( 0, budget.remainingTextChars - Math.min( rawText.length, limit ) );

        return [ {
            'type': 'text',
            'text': `--- Attached Material: ${ asset.name } (${ normalized || 'text/plain' }) ---\n${ body }`
        } ];
    }

    const imageMediaType = IMAGE_MEDIA_TYPES[normalized];
    const isPdf = normalized === 'application/pdf';

    if ( !isPdf && !imageMediaType ) {
        return [ buildAssetFallbackBlock( asset, 'binary format not supported for inline prompt attachment' ) ];
    }

    const buffer = await res.arrayBuffer();

    if ( buffer.byteLength === 0 ) {
        return [ buildAssetFallbackBlock( asset, 'file is empty' ) ];
    }

    if ( buffer.byteLength > MAX_BINARY_ASSET_BYTES ) {
        return [ buildAssetFallbackBlock( asset, 'exceeds 10 MB inline attachment limit' ) ];
    }

    if ( buffer.byteLength > budget.remainingBinaryBytes ) {
        return [ buildAssetFallbackBlock( asset, 'total binary attachment limit exceeded' ) ];
    }

    budget.remainingBinaryBytes -= buffer.byteLength;
    const base64 = arrayBufferToBase64( buffer );

    if ( isPdf ) {
        return [ {
            'type': 'document',
            'title': asset.name,
            'source': {
                'type': 'base64',
                'media_type': 'application/pdf',
                'data': base64
            }
        } ];
    }

    return [
        {
            'type': 'text',
            'text': `Attached image: ${ asset.name }`
        },
        {
            'type': 'image',
            'source': {
                'type': 'base64',
                'media_type': imageMediaType,
                'data': base64
            }
        }
    ];
};

export const prependAssetBlocks = (
    messages: LlmMessage[],
    assetBlocks: LlmContentBlock[]
): LlmMessage[] => {
    if ( assetBlocks.length === 0 ) {
        return messages;
    }

    const firstUserIdx = messages.findIndex( m => m.role === 'user' );

    if ( firstUserIdx === -1 ) {
        return [
            {
                'role': 'user',
                'content': assetBlocks
            },
            ...messages
        ];
    }

    return messages.map( ( msg, idx ) => {
        if ( idx !== firstUserIdx ) {
            return msg;
        }

        const existingBlocks: LlmContentBlock[] = typeof msg.content === 'string'
            ? [ {
                'type': 'text',
                'text': msg.content
            } ]
            : msg.content;

        return {
            'role': 'user',
            'content': [
                ...assetBlocks,
                ...existingBlocks
            ]
        };
    } );
};
