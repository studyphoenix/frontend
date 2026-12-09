import type {
    ControllerCreatedResponse,
    ModelChatMessage
} from '@/ts/types/api';
import logger from '../logger';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

interface ChatDetailsResponse {
    'chatMessages'?: ModelChatMessage[];
}

const ensureOk = async ( response: Response, action: string ): Promise<Response> => {
    if ( !response.ok ) {
        throw new Error( `${ action } failed (${ response.status })` );
    }

    return response;
};

export const fetchChatMessages = async ( chatId: number ): Promise<ModelChatMessage[]> => {
    const response = await request.get( `/chats/get/${ encodeURIComponent( chatId ) }` );

    await ensureOk( response, 'Loading chat messages' );

    const data = await response.json() as ChatDetailsResponse;

    return Array.isArray( data?.chatMessages ) ? data.chatMessages : [];
};

export const createDetectiveChat = async ( name: string ): Promise<number | null> => {
    const cleanName = ( name.trim() || 'Detective Chat' ).slice( 0, 100 );
    const response = await request.put(
        '/chats/create',
        JSON.stringify( {
            'mode': 3,
            'name': cleanName.length >= 3 ? cleanName : 'Detective Chat'
        } )
    );

    await ensureOk( response, 'Creating detective chat' );

    const data = await response.json() as Partial<ControllerCreatedResponse>;

    logger.logCreated( 'chat', data?.id ?? -1 );

    return typeof data?.id === 'number' ? data.id : null;
};

export const persistChatMessage = async (
    chatId: number,
    userMessage: string,
    modelMessage: string,
    summary = ''
): Promise<number | null> => {
    const response = await request.put(
        `/chats/messages/add/${ encodeURIComponent( chatId ) }`,
        JSON.stringify( {
            'modelMessage': modelMessage,
            'summary': summary.slice( 0, 250 ),
            'userMessage': userMessage.slice( 0, 20000 )
        } )
    );

    await ensureOk( response, 'Saving chat message' );

    const data = await response.json() as Partial<ControllerCreatedResponse>;

    logger.logAIChatUsage( userMessage, modelMessage, 'detective-mode', data?.id ?? -1 );

    return typeof data?.id === 'number' ? data.id : null;
};
