export interface LlmTextBlock {
    'type': 'text';
    'text': string;
}

export type LlmImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

export interface LlmImageBlock {
    'type': 'image';
    'source': {
        'type': 'base64';
        'media_type': LlmImageMediaType;
        'data': string;
    };
}

export interface LlmDocumentBlock {
    'type': 'document';
    'source': {
        'type': 'base64';
        'media_type': 'application/pdf';
        'data': string;
    };
    'title'?: string;
}

export type LlmContentBlock = LlmTextBlock | LlmImageBlock | LlmDocumentBlock;

export interface LlmMessage {
    'role': 'user' | 'assistant';
    'content': string | LlmContentBlock[];
}
