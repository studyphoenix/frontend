import {
    EXT_TO_MEDIA_TYPE,
    SUPPORTED_MEDIA_TYPES,
    UPLOAD_ACCEPT_ATTRIBUTE,
    isTextPreviewableMediaType,
    resolveUploadMeta
} from '../media-types.ts';
import assert from 'node:assert/strict';
import test from 'node:test';

test( 'every extension fallback maps to a backend-supported media type', () => {
    for ( const [
        ext,
        mediaType
    ] of Object.entries( EXT_TO_MEDIA_TYPE ) ) {
        assert.ok(
            SUPPORTED_MEDIA_TYPES[mediaType],
            `Extension .${ ext } maps to unsupported mediaType ${ mediaType }`
        );
        assert.ok( UPLOAD_ACCEPT_ATTRIBUTE.includes( `.${ ext }` ) );
    }
} );

test( 'resolves direct MIME types including image/jpeg compatibility and new image/code types', () => {
    assert.deepEqual( resolveUploadMeta( {
        'name': 'photo.jpeg',
        'type': 'image/jpeg'
    } ), {
        'mediaType': 'image/jpeg',
        'ext': 'jpg'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'diagram.webp',
        'type': 'image/webp'
    } ), {
        'mediaType': 'image/webp',
        'ext': 'webp'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'icon.svg',
        'type': 'image/svg+xml'
    } ), {
        'mediaType': 'image/svg+xml',
        'ext': 'svg'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'notes.md',
        'type': 'text/markdown'
    } ), {
        'mediaType': 'text/markdown',
        'ext': 'md'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'script.py',
        'type': 'text/x-python'
    } ), {
        'mediaType': 'text/x-python',
        'ext': 'py'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'paper.tex',
        'type': 'application/x-tex'
    } ), {
        'mediaType': 'application/x-tex',
        'ext': 'tex'
    } );
} );

test( 'normalizes MIME parameters and browser aliases', () => {
    assert.deepEqual( resolveUploadMeta( {
        'name': 'notes.txt',
        'type': 'Text/Plain; charset=utf-8'
    } ), {
        'mediaType': 'text/plain',
        'ext': 'txt'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'main.c',
        'type': 'text/x-csrc'
    } ), {
        'mediaType': 'text/x-c',
        'ext': 'c'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'main.h',
        'type': 'text/x-chdr'
    } ), {
        'mediaType': 'text/x-hdr',
        'ext': 'h'
    } );
    assert.deepEqual( resolveUploadMeta( {
        'name': 'readme.md',
        'type': 'text/x-markdown'
    } ), {
        'mediaType': 'text/markdown',
        'ext': 'md'
    } );
} );

test( 'falls back to filename extension when browser leaves type empty or generic', () => {
    const cases: Array<{
        'name': string;
        'type': string;
        'mediaType': string;
        'ext': string;
    }> = [
        {
            'name': 'report.tex',
            'type': '',
            'mediaType': 'text/x-tex',
            'ext': 'tex'
        },
        {
            'name': 'lib.rs',
            'type': 'application/octet-stream',
            'mediaType': 'text/rust',
            'ext': 'rs'
        },
        {
            'name': 'main.go',
            'type': '',
            'mediaType': 'text/x-go',
            'ext': 'go'
        },
        {
            'name': 'solver.cpp',
            'type': '',
            'mediaType': 'text/x-c++src',
            'ext': 'cpp'
        },
        {
            'name': 'solver.hpp',
            'type': '',
            'mediaType': 'text/x-c++hdr',
            'ext': 'hpp'
        },
        {
            'name': 'types.h',
            'type': '',
            'mediaType': 'text/x-hdr',
            'ext': 'h'
        },
        {
            'name': 'config.yaml',
            'type': '',
            'mediaType': 'text/yaml',
            'ext': 'yaml'
        },
        {
            'name': 'Cargo.toml',
            'type': '',
            'mediaType': 'application/toml',
            'ext': 'toml'
        },
        {
            'name': 'build.sh',
            'type': '',
            'mediaType': 'text/x-sh',
            'ext': 'sh'
        },
        {
            'name': 'proof.ml',
            'type': '',
            'mediaType': 'text/x-ocaml',
            'ext': 'ml'
        },
        {
            'name': 'panel.qml',
            'type': '',
            'mediaType': 'text/qml',
            'ext': 'qml'
        },
        {
            'name': 'README.md',
            'type': '',
            'mediaType': 'text/markdown',
            'ext': 'md'
        }
    ];

    for ( const item of cases ) {
        assert.deepEqual( resolveUploadMeta( {
            'name': item.name,
            'type': item.type
        } ), {
            'mediaType': item.mediaType,
            'ext': item.ext
        } );
    }
} );

test( 'rejects unsupported files and extensionless files with no MIME type', () => {
    assert.equal( resolveUploadMeta( {
        'name': 'archive.zip',
        'type': 'application/zip'
    } ), null );
    assert.equal( resolveUploadMeta( {
        'name': 'program.exe',
        'type': ''
    } ), null );
    assert.equal( resolveUploadMeta( {
        'name': 'Makefile',
        'type': ''
    } ), null );
} );

test( 'identifies text-previewable media types accurately', () => {
    assert.equal( isTextPreviewableMediaType( 'text/plain; charset=utf-8' ), true );
    assert.equal( isTextPreviewableMediaType( 'text/x-python' ), true );
    assert.equal( isTextPreviewableMediaType( 'application/json' ), true );
    assert.equal( isTextPreviewableMediaType( 'application/x-tex' ), true );
    assert.equal( isTextPreviewableMediaType( 'application/yaml' ), true );
    assert.equal( isTextPreviewableMediaType( 'application/pdf' ), false );
    assert.equal( isTextPreviewableMediaType( 'image/png' ), false );
} );
