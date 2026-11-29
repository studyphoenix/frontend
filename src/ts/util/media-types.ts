import type {
    UploadTypeMeta
} from '@/ts/types/media-types';

export const normalizeMediaType = ( mediaType: string ): string => {
    return mediaType.split( ';' )[0].trim().toLowerCase();
};

export const SUPPORTED_MEDIA_TYPES: Record<string, string> = {
    'application/pdf': 'pdf',
    'application/json': 'json',
    'application/toml': 'toml',
    'application/yml': 'yml',
    'application/yaml': 'yaml',
    'application/x-yaml': 'yaml',
    'application/javascript': 'mjs',
    'application/typescript': 'ts',
    'application/x-javascript': 'mjs',
    'application/x-php': 'php',
    'application/x-sh': 'sh',
    'application/x-tex': 'tex',
    'application/xml': 'xml',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'image/jpg': 'jpg',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/svg+xml': 'svg',
    'image/webp': 'webp',
    'text/css': 'css',
    'text/csv': 'csv',
    'text/html': 'html',
    'text/javascript': 'js',
    'text/typescript': 'ts',
    'text/markdown': 'md',
    'text/plain': 'txt',
    'text/qml': 'qml',
    'text/rust': 'rs',
    'text/yml': 'yml',
    'text/yaml': 'yaml',
    'text/xml': 'xml',
    'text/x-asm': 's',
    'text/x-java': 'java',
    'text/x-go': 'go',
    'text/x-lua': 'lua',
    'text/x-ocaml': 'ml',
    'text/x-python': 'py',
    'text/x-c': 'c',
    'text/x-c++src': 'cpp',
    'text/x-c++hdr': 'hpp',
    'text/x-src': 'c',
    'text/x-hdr': 'h',
    'text/x-shellscript': 'sh',
    'text/x-tex': 'tex',
    'text/x-sh': 'sh'
};

const MIME_TYPE_ALIASES: Record<string, string> = {
    'text/x-csrc': 'text/x-c',
    'text/x-chdr': 'text/x-hdr',
    'text/x-markdown': 'text/markdown',
    'text/x-yaml': 'text/yaml'
};

export const EXT_TO_MEDIA_TYPE: Record<string, string> = {
    'pdf': 'application/pdf',
    'json': 'application/json',
    'toml': 'application/toml',
    'yml': 'text/yml',
    'yaml': 'text/yaml',
    'mjs': 'application/javascript',
    'js': 'text/javascript',
    'ts': 'text/typescript',
    'php': 'application/x-php',
    'sh': 'text/x-sh',
    'tex': 'text/x-tex',
    'xml': 'text/xml',
    'gif': 'image/gif',
    'heic': 'image/heic',
    'heif': 'image/heif',
    'jpg': 'image/jpg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'svg': 'image/svg+xml',
    'webp': 'image/webp',
    'css': 'text/css',
    'csv': 'text/csv',
    'html': 'text/html',
    'htm': 'text/html',
    'md': 'text/markdown',
    'markdown': 'text/markdown',
    'txt': 'text/plain',
    'qml': 'text/qml',
    'rs': 'text/rust',
    's': 'text/x-asm',
    'asm': 'text/x-asm',
    'java': 'text/x-java',
    'go': 'text/x-go',
    'lua': 'text/x-lua',
    'ml': 'text/x-ocaml',
    'py': 'text/x-python',
    'c': 'text/x-c',
    'cpp': 'text/x-c++src',
    'cc': 'text/x-c++src',
    'cxx': 'text/x-c++src',
    'hpp': 'text/x-c++hdr',
    'hh': 'text/x-c++hdr',
    'hxx': 'text/x-c++hdr',
    'h': 'text/x-hdr'
};

export const UPLOAD_ACCEPT_ATTRIBUTE: string = Object.keys( EXT_TO_MEDIA_TYPE )
    .map( ext => `.${ ext }` )
    .join( ',' );

const TEXT_APPLICATION_MEDIA_TYPES = new Set<string>( [
    'application/json',
    'application/toml',
    'application/yml',
    'application/yaml',
    'application/x-yaml',
    'application/javascript',
    'application/typescript',
    'application/x-javascript',
    'application/x-php',
    'application/x-sh',
    'application/x-tex',
    'application/xml'
] );

export const resolveUploadMeta = ( file: {
    'name': string;
    'type': string;
} ): UploadTypeMeta | null => {
    const rawMime = normalizeMediaType( file.type );
    const canonicalMime = MIME_TYPE_ALIASES[rawMime] ?? rawMime;
    const directExt = SUPPORTED_MEDIA_TYPES[canonicalMime];

    if ( directExt ) {
        return {
            'mediaType': canonicalMime,
            'ext': directExt
        };
    }

    if ( !file.name.includes( '.' ) ) {
        return null;
    }

    const ext = file.name.split( '.' ).pop()
        ?.trim()
        .toLowerCase() ?? '';
    const mappedType = EXT_TO_MEDIA_TYPE[ext];

    if ( mappedType && SUPPORTED_MEDIA_TYPES[mappedType] ) {
        return {
            'mediaType': mappedType,
            'ext': SUPPORTED_MEDIA_TYPES[mappedType]
        };
    }

    return null;
};

export const isTextPreviewableMediaType = ( mediaType: string ): boolean => {
    const normalized = normalizeMediaType( mediaType );

    return normalized.startsWith( 'text/' ) || TEXT_APPLICATION_MEDIA_TYPES.has( normalized );
};
