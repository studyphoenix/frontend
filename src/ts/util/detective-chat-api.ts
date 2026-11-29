import {
    request
} from '@janishutz/oidc-login-sdk-browser';
import type {
    ModelChatMessage
} from '@/ts/types/api';

interface ChatDetailsResponse {
    'chatMessages'?: ModelChatMessage[];
}

interface CreateChatResponse {
    'id'?: number;
}

export const fetchChatMessages = async ( chatId: number ): Promise<ModelChatMessage[]> => {
    const response = await request.get( `/chats/get/${ encodeURIComponent( chatId ) }` );
    const data = await response.json() as ChatDetailsResponse;

    return Array.isArray( data?.chatMessages ) ? data.chatMessages : [];
};

export const createDetectiveChat = async ( name: string ): Promise<number | null> => {
    const response = await request.put( '/chats/create', JSON.stringify( {
        'mode': 3,
        'name': name || 'Detective Chat'
    } ) );
    const data = await response.json() as CreateChatResponse;

    return typeof data?.id === 'number' ? data.id : null;
};

export const persistChatMessage = async (
    chatId: number,
    userMessage: string,
    modelMessage: string,
    summary = ''
): Promise<void> => {
    await request.put( `/chats/messages/add/${ encodeURIComponent( chatId ) }`, JSON.stringify( {
        'modelMessage': modelMessage,
        'summary': summary,
        'userMessage': userMessage
    } ) );
};