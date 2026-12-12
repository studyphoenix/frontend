<script setup lang="ts">
    import type {
        ControllerCreatedResponse,
        ModelAddChatMessageRequest,
        ModelAsset,
        ModelChatMessage
    } from '@/ts/types/api';
    import {
        callLlm,
        isLlmMockEnabled
    } from '@/ts/ai/llm-client';
    import {
        ref,
        watch
    } from 'vue';
    import ChatRenderer from '@/components/chat/ChatRenderer.vue';
    import type {
        LlmMessage
    } from '@/ts/types/ai';
    import {
        loadAssetContentBlocks
    } from '@/ts/ai/asset-context';
    import logger from '@/ts/logger';
    import {
        prependAssetBlocks
    } from '@/ts/ai/asset-payload';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';

    const props = defineProps<{
        'chatId': number | null;
        'assets'?: ModelAsset[];
        'contextPrompt'?: string;
    }>();
    const CHAT_SYSTEM_PROMPT = 'You are a helpful university study tutor in StudyPhoenix. Answer the student clearly and concisely, encouraging active understanding rather than just giving bare answers.';
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const canSend = ref( true );
    const compKey = ref( 0 );
    const userMessage = ref( '' );
    const error = ref<string | null>( null );
    const msgs = ref<ModelChatMessage[]>( [] );

    const buildLlmHistory = ( history: ModelChatMessage[], prompt: string ): LlmMessage[] => {
        const llmMessages: LlmMessage[] = [];

        for ( const turn of history ) {
            if ( turn.userMessage.trim() ) {
                llmMessages.push( {
                    'role': 'user',
                    'content': turn.userMessage
                } );
            }

            if ( turn.modelMessage.trim() ) {
                llmMessages.push( {
                    'role': 'assistant',
                    'content': turn.modelMessage
                } );
            }
        }

        llmMessages.push( {
            'role': 'user',
            'content': prompt
        } );

        return llmMessages;
    };

    const buildSystemPrompt = (): string => {
        const extra = props.contextPrompt?.trim();

        return extra
            ? `${ CHAT_SYSTEM_PROMPT }\n\n${ extra }`
            : CHAT_SYSTEM_PROMPT;
    };

    const requestChatReply = async ( history: ModelChatMessage[], prompt: string ): Promise<string> => {
        if ( isLlmMockEnabled() ) {
            const cardMatch = props.contextPrompt?.match( /^- Flashcard Title:\s*(.+)$/m );
            const cardSuffix = cardMatch ? ` on "${ cardMatch[1].trim() }"` : '';

            return `Mock tutor reply${ cardSuffix } regarding "${ prompt.slice( 0, 80 ) }": focus on the underlying definition and trace one small example step by step.`;
        }

        const assetBlocks = await loadAssetContentBlocks( props.assets ?? [] );
        const llmMessages = prependAssetBlocks( buildLlmHistory( history, prompt ), assetBlocks );

        return await callLlm( buildSystemPrompt(), llmMessages, 1536 );
    };

    const loadMsgs = async ( chatId: number | null ) => {
        error.value = null;

        if ( isBackendless || chatId === null || chatId <= 0 ) {
            msgs.value = [];

            return;
        }

        try {
            const res = await request.get( `/chats/get/${ chatId }` );

            if ( !res.ok ) {
                throw new Error( `Failed to load messages (${ res.status }).` );
            }

            const data = await res.json();

            msgs.value = Array.isArray( data?.chatMessages ) ? data.chatMessages : [];
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to load messages.';
            msgs.value = [];
        }
    };

    const createMessage = async ( chatId: number, modelMessage: string, prompt: string ): Promise<number> => {
        const data: ModelAddChatMessageRequest = {
            'modelMessage': modelMessage,
            'summary': prompt.slice( 0, 240 ),
            'userMessage': prompt
        };
        const res = await request.put( `/chats/messages/add/${ chatId }`, JSON.stringify( data ) );

        if ( !res.ok ) {
            throw new Error( `Failed to save message (${ res.status }).` );
        }

        const created = await res.json() as ControllerCreatedResponse;

        logger.logAIChatUsage( prompt, modelMessage, 'standard-chat', created.id );

        return created.id;
    };

    const send = async () => {
        const trimmed = userMessage.value.trim();

        if ( !trimmed || !canSend.value ) {
            return;
        }

        error.value = null;
        canSend.value = false;
        userMessage.value = '';

        try {
            const reply = await requestChatReply( msgs.value, trimmed );
            const persistedId = !isBackendless && props.chatId !== null && props.chatId > 0
                ? await createMessage( props.chatId, reply, trimmed )
                : Date.now();

            msgs.value.push( {
                'chatId': props.chatId ?? 0,
                'id': persistedId,
                'userMessage': trimmed,
                'modelMessage': reply,
                'summary': trimmed.slice( 0, 240 ),
                'updatedAt': new Date().toISOString()
            } );
            compKey.value++;
        } catch ( err ) {
            userMessage.value = trimmed;
            error.value = err instanceof Error ? err.message : 'Failed to send message.';
        } finally {
            canSend.value = true;
        }
    };

    const del = async ( messageId: number ) => {
        error.value = null;

        try {
            if ( !isBackendless && props.chatId !== null && props.chatId > 0 ) {
                const res = await request.deleteRequest( `/chats/messages/delete/${ messageId }` );

                if ( !res.ok ) {
                    throw new Error( `Failed to delete message (${ res.status }).` );
                }
            }

            const idx = msgs.value.findIndex( obj => obj.id === messageId );

            if ( idx !== -1 ) {
                msgs.value.splice( idx, 1 );
                compKey.value++;
            }
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to delete message.';
        }
    };

    watch( () => props.chatId, chatId => {
        loadMsgs( chatId );
    }, {
        'immediate': true
    } );
</script>

<template>
    <v-container class="chat-view fill-height d-flex flex-column px-0">
        <v-alert
            v-if="error"
            class="mb-3 w-100 flex-0-0"
            closable
            density="compact"
            :icon="false"
            type="error"
            variant="tonal"
            @click:close="error = null"
        >
            {{ error }}

            <template #close="{ props: closeProps }">
                <v-btn
                    v-bind="closeProps"
                    color="error"
                />
            </template>
        </v-alert>

        <ChatRenderer
            :key="compKey"
            class="chat-messages flex-grow-1 w-100 flex-column d-flex text-body-2"
            :messages="msgs"
            @del="del"
        />
        <v-sheet
            class="chat-composer flex-shrink-0 d-flex align-center ga-2 pa-2 border rounded-lg w-100"
            style="position: sticky; bottom: 0;"
        >
            <v-text-field
                v-model="userMessage"
                autofocus
                density="compact"
                :disabled="!canSend"
                hide-details
                label="Ask Anything"
                variant="outlined"
                @keypress.enter="send"
            />
            <v-btn
                aria-label="Send message"
                color="primary"
                :disabled="!canSend || !userMessage.trim()"
                height="40"
                icon="mdi-send"
                :loading="!canSend"
                variant="tonal"
                width="40"
                @click="send"
            />
        </v-sheet>
    </v-container>
</template>

<style scoped lang="scss">
    .chat-messages {
        min-height: 0;
    }
</style>
