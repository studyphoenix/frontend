import {
    type AssetEncodingBudget,
    buildAssetFallbackBlock,
    createAssetEncodingBudget,
    encodeAssetResponse,
    isTextAssetMediaType
} from '@/ts/ai/asset-payload';
import type {
    LlmContentBlock
} from '@/ts/types/ai';
import type {
    ModelAsset
} from '@/ts/types/api';
import {
    normalizeMediaType
} from '@/ts/util/media-types';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

type CachedRawAsset
    = | {
        'kind': 'text';
        'text': string;
    }
    | {
        'kind': 'binary';
        'buffer': ArrayBuffer;
    };

const rawAssetCache = new Map<string, CachedRawAsset>();

const cacheKey = ( asset: ModelAsset ): string => {
    return `${ asset.id }:${ asset.updatedAt }:${ asset.mediaType }`;
};

const toSyntheticResponse = ( entry: CachedRawAsset, mediaType: string ): Response => {
    const body = entry.kind === 'text' ? entry.text : entry.buffer;

    return new Response( body, {
        'status': 200,
        'headers': {
            'Content-Type': mediaType || 'application/octet-stream'
        }
    } );
};

const loadSingleAsset = async (
    asset: ModelAsset,
    budget: AssetEncodingBudget
): Promise<LlmContentBlock[]> => {
    const key = cacheKey( asset );
    const normalized = normalizeMediaType( asset.mediaType );
    const cached = rawAssetCache.get( key );

    if ( cached ) {
        return encodeAssetResponse( asset, toSyntheticResponse( cached, normalized ), budget );
    }

    try {
        const res = await request.get( `/assets/download/${ asset.id }` );

        if ( !res.ok ) {
            return encodeAssetResponse( asset, res, budget );
        }

        const entry: CachedRawAsset = isTextAssetMediaType( normalized )
            ? {
                'kind': 'text',
                'text': await res.text()
            }
            : {
                'kind': 'binary',
                'buffer': await res.arrayBuffer()
            };

        rawAssetCache.set( key, entry );

        return encodeAssetResponse( asset, toSyntheticResponse( entry, normalized ), budget );
    } catch {
        return [ buildAssetFallbackBlock( asset, 'network error while downloading asset' ) ];
    }
};

export const loadAssetContentBlocks = async ( assets: ModelAsset[] ): Promise<LlmContentBlock[]> => {
    if ( import.meta.env.VITE_BACKENDLESS === 'true' || assets.length === 0 ) {
        return [];
    }

    const seen = new Set<number>();
    const uniqueAssets: ModelAsset[] = [];

    for ( const asset of assets ) {
        if ( asset && Number.isFinite( asset.id ) && asset.id > 0 && !seen.has( asset.id ) ) {
            seen.add( asset.id );
            uniqueAssets.push( asset );
        }
    }

    const budget = createAssetEncodingBudget();
    const groups: LlmContentBlock[][] = [];

    for ( const asset of uniqueAssets ) {
        groups.push( await loadSingleAsset( asset, budget ) );
    }

    return groups.flat();
};
