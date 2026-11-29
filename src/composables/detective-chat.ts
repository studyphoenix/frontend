import {
    computed,
    nextTick,
    ref,
    watch,
    type Ref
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

const LENGTHS: DetectiveTextLength[] = [ 'short', 'medium', 'long' ];
const LABELS: Record<DetectiveTextLength, string> = {
    'short': 'Short',
    'medium': 'Medium',
    'long': 'Long'
};

export const useDetectiveChat = (
    chatId: Ref<number | null>,
    chatName: Ref<string>,
    selectedAsset: Ref<ModelAsset | null>,
    activeAssets?: Ref<ModelAsset[]>
) => {
    const userInput = ref( '' );
    const isSending = ref( false );
    const errorMessage = ref<string | null>( null );
    const messages = ref<ModelChatMessage[]>( [] );
    const scrollContainer = ref<HTMLElement | null>( null );
    const textLength = ref( 1 );
    const onlyFromSource = ref( false );
    const clueCounter = ref( 0 );

    const mappedLength = computed<DetectiveTextLength>( () => LENGTHS[textLength.value] ?? 'medium' );
    const textLengthLabel = computed( () => LABELS[mappedLength.value] );
    const canSend = computed( () => !isSending.value && userInput.value.trim().length > 0 );

    const scrollToBottom = async () => {
        await nextTick();

        if ( scrollContainer.value ) {
            scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight;
        }
    };

    watch( chatId, async id => {
        if ( !id ) {
            messages.value = [];

            return;
        }

        try {
            messages.value = await fetchChatMessages( id );
            await scrollToBottom();
        } catch {
            messages.value = [];
        }
    }, { 'immediate': true } );

    const getHistory = (): DetectiveHistoryTurn[] => {
        return messages.value.slice( -4 ).flatMap( entry => {
            const turns: DetectiveHistoryTurn[] = [];

            if ( entry.userMessage ) {
                turns.push( { 'role': 'user', 'content': entry.userMessage } );
            }

            if ( entry.modelMessage && entry.modelMessage !== '...' ) {
                turns.push( { 'role': 'assistant', 'content': entry.modelMessage } );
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
        const idx = messages.value.length;

        messages.value.push( {
            'id': Date.now(),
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

            let activeId = chatId.value;

            try {
                if ( !activeId ) {
                    activeId = await createDetectiveChat( chatName.value );

                    if ( activeId ) {
                        chatId.value = activeId;
                    }
                }

                if ( activeId && trimmed.length >= 3 ) {
                    await persistChatMessage( activeId, trimmed, reply );
                }
            } catch {
                // Backend optional: lokal weitermachen, wenn :8080 nicht erreichbar ist
            }

            const current = messages.value[idx];

            if ( current ) {
                messages.value[idx] = {
                    ...current,
                    'chatId': activeId ?? current.chatId,
                    'modelMessage': reply,
                    'updatedAt': new Date().toISOString()
                };
            }

            await scrollToBottom();
        } catch ( err ) {
            const current = messages.value[idx];

            if ( current ) {
                messages.value[idx] = { ...current, 'modelMessage': '' };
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
        const promptText = userInput.value.trim() || 'Give me a clue for the next step.';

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