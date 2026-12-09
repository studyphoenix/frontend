import {
    type Ref,
    computed,
    nextTick,
    ref,
    watch
} from 'vue';
import {
    createDetectiveChat,
    fetchChatMessages,
    persistChatMessage
} from '@/ts/util/detective-chat-api';
import {
    askDetectiveTutor
} from '@/ts/ai/detective-tutor';
import type {
    DetectiveHistoryTurn,
    DetectiveReplyKind,
    DetectiveTextLength
} from '@/ts/prompts/detective';
import type {
    ModelAsset,
    ModelChatMessage
} from '@/ts/types/api';

interface ChatSessionState {
    'messages': ModelChatMessage[];
    'clueCounter': number;
}

const LENGTHS: DetectiveTextLength[] = [
    'short',
    'medium',
    'long'
];
const LABELS: Record<DetectiveTextLength, string> = {
    'short': 'Short',
    'medium': 'Medium',
    'long': 'Long'
};
const sessionStore = new Map<string, ChatSessionState>();

const getSessionState = ( key: string ): ChatSessionState => {
    let entry = sessionStore.get( key );

    if ( !entry ) {
        entry = {
            'messages': [],
            'clueCounter': 0
        };
        sessionStore.set( key, entry );
    }

    return entry;
};

export const useDetectiveChat = (
    chatId: Ref<number | null>,
    chatName: Ref<string>,
    selectedAsset: Ref<ModelAsset | null>,
    activeAssets?: Ref<ModelAsset[]>
) => {
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const sessionKey = computed( () => {
        return chatId.value ? `id:${ chatId.value }` : `name:${ chatName.value }`;
    } );
    const initialSession = getSessionState( sessionKey.value );
    const userInput = ref( '' );
    const isSending = ref( false );
    const errorMessage = ref<string | null>( null );
    const messages = ref<ModelChatMessage[]>( initialSession.messages );
    const scrollContainer = ref<HTMLElement | null>( null );
    const textLength = ref( 1 );
    const onlyFromSource = ref( false );
    const clueCounter = ref( initialSession.clueCounter );
    const mappedLength = computed<DetectiveTextLength>( () => {
        return LENGTHS[textLength.value] ?? 'medium';
    } );
    const textLengthLabel = computed( () => LABELS[mappedLength.value] );
    const canSend = computed( () => !isSending.value && userInput.value.trim().length > 0 );

    const scrollToBottom = async () => {
        await nextTick();

        if ( scrollContainer.value ) {
            scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight;
        }
    };

    watch( [
        messages,
        clueCounter
    ], () => {
        sessionStore.set( sessionKey.value, {
            'messages': messages.value,
            'clueCounter': clueCounter.value
        } );
    }, {
        'deep': true
    } );

    watch( chatId, async ( id, prevId ) => {
        const nextSession = getSessionState( id ? `id:${ id }` : `name:${ chatName.value }` );

        messages.value = nextSession.messages;
        clueCounter.value = nextSession.clueCounter;

        if ( !id || isBackendless || id === prevId ) {
            return;
        }

        try {
            const fetched = await fetchChatMessages( id );

            if ( fetched.length > 0 || messages.value.length === 0 ) {
                messages.value = fetched;
                nextSession.messages = fetched;
            }

            await scrollToBottom();
        } catch {
            // Lokale Nachrichten bei Fehler oder Offline-Modus behalten
        }
    }, {
        'immediate': true
    } );

    const getHistory = (): DetectiveHistoryTurn[] => {
        return messages.value.slice( -4 ).flatMap( entry => {
            const turns: DetectiveHistoryTurn[] = [];

            if ( entry.userMessage ) {
                turns.push( {
                    'role': 'user',
                    'content': entry.userMessage
                } );
            }

            if ( entry.modelMessage && entry.modelMessage !== '...' ) {
                turns.push( {
                    'role': 'assistant',
                    'content': entry.modelMessage
                } );
            }

            return turns;
        } );
    };

    const getAssets = () => {
        const list = activeAssets?.value?.length
            ? activeAssets.value
            : selectedAsset.value ? [ selectedAsset.value ] : [];

        return list.map( a => ( {
            'name': a.name,
            'mediaType': a.mediaType,
            'isFocused': selectedAsset.value?.id === a.id
        } ) );
    };

    const syncWithBackend = async (
        userMessage: string,
        modelMessage: string
    ): Promise<{
        'chatId': number | null;
        'messageId': number | null
    }> => {
        let activeId = chatId.value;

        if ( isBackendless ) {
            return {
                'chatId': activeId,
                'messageId': null
            };
        }

        try {
            if ( !activeId ) {
                activeId = await createDetectiveChat( chatName.value );

                if ( activeId ) {
                    chatId.value = activeId;
                }
            }

            if ( activeId && userMessage.length >= 3 ) {
                const persistedId = await persistChatMessage( activeId, userMessage, modelMessage );

                return {
                    'chatId': activeId,
                    'messageId': persistedId
                };
            }
        } catch {
            // Backend optional: lokal weitermachen, wenn :8080 nicht erreichbar ist oder CORS blockiert
        }

        return {
            'chatId': activeId,
            'messageId': null
        };
    };

    const dispatchPrompt = async ( text: string, kind: DetectiveReplyKind ) => {
        const trimmed = text.trim();

        if ( !trimmed || isSending.value ) {
            return;
        }

        errorMessage.value = null;
        isSending.value = true;

        if ( kind === 'hint' ) {
            clueCounter.value += 1;
        }

        const now = new Date().toISOString();
        const tempId = Date.now();
        const idx = messages.value.length;

        messages.value.push( {
            'id': tempId,
            'chatId': chatId.value ?? 0,
            'userMessage': trimmed,
            'modelMessage': '...',
            'summary': '',
            'updatedAt': now
        } );
        await scrollToBottom();

        try {
            const reply = await askDetectiveTutor( {
                'taskPrompt': chatName.value,
                'userInput': trimmed,
                'kind': kind === 'hint' ? 'hint' : kind === 'check' ? 'check' : 'question',
                'clueNumber': Math.max( 1, clueCounter.value ),
                'textLength': mappedLength.value,
                'onlyFromSource': onlyFromSource.value,
                'assets': getAssets(),
                'history': getHistory()
            } );
            const synced = await syncWithBackend( trimmed, reply );
            const current = messages.value[idx];

            if ( current ) {
                messages.value[idx] = {
                    ...current,
                    'id': synced.messageId ?? current.id,
                    'chatId': synced.chatId ?? current.chatId,
                    'modelMessage': reply,
                    'updatedAt': new Date().toISOString()
                };
            }

            await scrollToBottom();
        } catch ( err ) {
            const current = messages.value[idx];

            if ( current ) {
                messages.value[idx] = {
                    ...current,
                    'modelMessage': ''
                };
            }

            errorMessage.value = err instanceof Error ? err.message : 'Failed to get response from tutor.';
        } finally {
            isSending.value = false;
        }
    };

    const sendMessage = async () => {
        if ( !canSend.value ) {
            return;
        }

        const current = userInput.value;

        userInput.value = '';
        await dispatchPrompt( current, 'question' );
    };

    const triggerHint = async () => {
        const promptText = userInput.value.trim() || 'Give me a hint for the next step.';

        userInput.value = '';
        await dispatchPrompt( promptText, 'hint' );
    };

    return {
        userInput,
        isSending,
        errorMessage,
        messages,
        scrollContainer,
        textLength,
        onlyFromSource,
        textLengthLabel,
        canSend,
        sendMessage,
        triggerHint
    };
};