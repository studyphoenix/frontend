import {
    MAX_BINARY_ASSET_BYTES,
    MAX_TEXT_ASSET_CHARS,
    createAssetEncodingBudget,
    encodeAssetResponse,
    prependAssetBlocks
} from '../asset-payload.ts';
import type {
    ModelAsset
} from '../../types/api.d.ts';
import assert from 'node:assert/strict';
import test from 'node:test';

const makeAsset = ( overrides: Partial<ModelAsset> = {} ): ModelAsset => ( {
    'id': 1,
    'name': 'Lecture Notes',
    'mediaType': 'text/plain',
    'icon': 'mdi-file-document-outline',
    'updatedAt': '2026-12-10T20:00:00Z',
    ...overrides
} );

test( 'encodeAssetResponse encodes text and LaTeX assets into labeled text blocks', async () => {
    const asset = makeAsset( {
        'name': 'week1.tex',
        'mediaType': 'text/x-tex'
    } );
    const res = new Response( '\\section{Vectors}\nSpan and basis.', {
        'status': 200
    } );
    const blocks = await encodeAssetResponse( asset, res );

    assert.equal( blocks.length, 1 );
    assert.equal( blocks[0].type, 'text' );

    if ( blocks[0].type === 'text' ) {
        assert.match( blocks[0].text, /week1\.tex/ );
        assert.match( blocks[0].text, /\\section\{Vectors\}/ );
    }
} );

test( 'encodeAssetResponse encodes PDF assets as base64 document blocks', async () => {
    const pdfBytes = new TextEncoder().encode( '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n' );
    const asset = makeAsset( {
        'name': 'slides.pdf',
        'mediaType': 'application/pdf'
    } );
    const res = new Response( pdfBytes, {
        'status': 200
    } );
    const blocks = await encodeAssetResponse( asset, res );

    assert.equal( blocks.length, 1 );
    assert.equal( blocks[0].type, 'document' );

    if ( blocks[0].type === 'document' ) {
        assert.equal( blocks[0].title, 'slides.pdf' );
        assert.equal( blocks[0].source.media_type, 'application/pdf' );
        assert.equal(
            blocks[0].source.data,
            Buffer.from( pdfBytes ).toString( 'base64' )
        );
    }
} );

test( 'encodeAssetResponse normalizes image/jpg to image/jpeg and includes filename', async () => {
    const imgBytes = new Uint8Array( [
        0xff,
        0xd8,
        0xff,
        0xe0
    ] );
    const asset = makeAsset( {
        'name': 'diagram.jpg',
        'mediaType': 'image/jpg'
    } );
    const res = new Response( imgBytes, {
        'status': 200
    } );
    const blocks = await encodeAssetResponse( asset, res );

    assert.equal( blocks.length, 2 );
    assert.equal( blocks[0].type, 'text' );
    assert.equal( blocks[1].type, 'image' );

    if ( blocks[1].type === 'image' ) {
        assert.equal( blocks[1].source.media_type, 'image/jpeg' );
        assert.equal( blocks[1].source.data, Buffer.from( imgBytes ).toString( 'base64' ) );
    }
} );

test( 'encodeAssetResponse truncates oversized text and rejects oversized binary files cleanly', async () => {
    const longText = 'x'.repeat( MAX_TEXT_ASSET_CHARS + 50 );
    const textBlocks = await encodeAssetResponse(
        makeAsset( {
            'name': 'big.txt',
            'mediaType': 'text/plain'
        } ),
        new Response( longText, {
            'status': 200
        } )
    );

    assert.equal( textBlocks.length, 1 );

    if ( textBlocks[0].type === 'text' ) {
        assert.match( textBlocks[0].text, /\[truncated\]/ );
    }

    const hugePdf = new Uint8Array( MAX_BINARY_ASSET_BYTES + 1 );
    const binaryBlocks = await encodeAssetResponse(
        makeAsset( {
            'name': 'huge.pdf',
            'mediaType': 'application/pdf'
        } ),
        new Response( hugePdf, {
            'status': 200
        } ),
        createAssetEncodingBudget()
    );

    assert.equal( binaryBlocks.length, 1 );
    assert.equal( binaryBlocks[0].type, 'text' );

    if ( binaryBlocks[0].type === 'text' ) {
        assert.match( binaryBlocks[0].text, /10 MB/ );
    }
} );

test( 'encodeAssetResponse returns fallback notice on failed downloads or unsupported binary types', async () => {
    const failed = await encodeAssetResponse(
        makeAsset( {
            'name': 'missing.pdf',
            'mediaType': 'application/pdf'
        } ),
        new Response( null, {
            'status': 404
        } )
    );

    assert.equal( failed[0].type, 'text' );

    if ( failed[0].type === 'text' ) {
        assert.match( failed[0].text, /HTTP 404/ );
    }

    const unsupported = await encodeAssetResponse(
        makeAsset( {
            'name': 'photo.heic',
            'mediaType': 'image/heic'
        } ),
        new Response( new Uint8Array( [
            1,
            2,
            3
        ] ), {
            'status': 200
        } )
    );

    assert.equal( unsupported[0].type, 'text' );

    if ( unsupported[0].type === 'text' ) {
        assert.match( unsupported[0].text, /not supported/ );
    }
} );

test( 'prependAssetBlocks attaches asset content to the first user message', () => {
    const messages = prependAssetBlocks(
        [
            {
                'role': 'user',
                'content': 'First question'
            },
            {
                'role': 'assistant',
                'content': 'First answer'
            },
            {
                'role': 'user',
                'content': 'Follow-up'
            }
        ],
        [ {
            'type': 'text',
            'text': 'Attached material'
        } ]
    );

    assert.equal( messages.length, 3 );
    assert.ok( Array.isArray( messages[0].content ) );

    if ( Array.isArray( messages[0].content ) ) {
        assert.equal( messages[0].content.length, 2 );
        assert.equal( messages[0].content[0].type, 'text' );
        assert.deepEqual( messages[0].content[1], {
            'type': 'text',
            'text': 'First question'
        } );
    }

    assert.equal( messages[2].content, 'Follow-up' );
} );
