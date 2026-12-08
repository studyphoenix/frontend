<script setup lang="ts">
    import {
        ref, toRef
    } from 'vue';
    import ChatRenderer from '@/components/chat/ChatRenderer.vue';
    import {
        useDetectiveChat
    } from '@/composables/detective-chat';
    import type {
        ModelAsset
    } from '@/ts/types/api';

    const props = defineProps<{
        'chatId': number | null;
        'chatName': string;
        'selectedAsset': ModelAsset | null;
    }>();
    const settingsMenuOpen = ref( false );
    const {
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
    } = useDetectiveChat(
        toRef( props, 'chatId' ),
        toRef( props, 'chatName' ),
        toRef( props, 'selectedAsset' )
    );
</script>

<template>
    <div class="pane-column d-flex flex-column pb-3 w-100">
        <v-alert
            v-if="errorMessage"
            class="mb-2 flex-shrink-0"
            closable
            density="compact"
            type="error"
            variant="tonal"
            @click:close="errorMessage = null"
        >
            {{ errorMessage }}
        </v-alert>

        <div ref="scrollContainer" class="messages-scroll-area pr-1 mb-2">
            <v-sheet
                v-if="messages.length === 0"
                class="surface-card pa-4 text-center text-body-2 text-medium-emphasis"
                rounded="lg"
            >
                Ask a question or share a clue to start investigating.
            </v-sheet>
            <ChatRenderer
                :deletable="false"
                :messages="messages"
            />
        </div>

        <v-sheet
            class="composer-pill surface-card d-flex align-center ga-2 px-2 py-0 flex-shrink-0"
            rounded="pill"
        >
            <v-menu v-model="settingsMenuOpen" :close-on-content-click="false" location="top start">
                <template #activator="{ props: menuProps }">
                    <v-btn
                        v-bind="menuProps"
                        aria-label="Chat settings"
                        density="compact"
                        icon="mdi-dots-horizontal"
                        size="small"
                        variant="text"
                    />
                </template>
                <v-sheet class="surface-card pa-4" min-width="240" rounded="lg">
                    <div class="text-caption font-weight-medium mb-1">
                        Text length: {{ textLengthLabel }}
                    </div>
                    <div class="d-flex justify-space-between text-caption text-medium-emphasis">
                        <span>short</span>
                        <span>long</span>
                    </div>
                    <v-slider
                        v-model="textLength"
                        color="primary"
                        density="compact"
                        hide-details
                        :max="2"
                        :min="0"
                        :step="1"
                    />
                    <v-switch
                        v-model="onlyFromSource"
                        class="mt-2"
                        color="success"
                        density="compact"
                        hide-details
                        label="only from source"
                    />
                </v-sheet>
            </v-menu>

            <v-text-field
                v-model="userInput"
                class="flex-grow-1"
                density="compact"
                :disabled="isSending"
                hide-details
                placeholder="Ask for a hint or share your reasoning..."
                style="min-height: 36px;"
                variant="plain"
                @keydown.enter.exact.prevent="sendMessage"
            />

            <v-btn
                aria-label="Get a clue"
                color="amber-darken-2"
                density="compact"
                :disabled="isSending"
                height="32"
                icon="mdi-lightbulb-outline"
                size="small"
                title="Get a clue"
                variant="text"
                @click="triggerHint"
            />

            <v-btn
                color="primary"
                density="compact"
                :disabled="!canSend"
                height="32"
                icon="mdi-send"
                :loading="isSending"
                size="small"
                variant="tonal"
                width="32"
                @click="sendMessage"
            />
        </v-sheet>
    </div>
</template>

<style scoped lang="scss">
    .pane-column {
        box-sizing: border-box;
        height: 100%;
        min-height: 0;
        overflow: hidden;
    }

    .messages-scroll-area {
        box-sizing: border-box;
        flex: 1 1 0;
        min-height: 0;
        overflow-y: auto;
    }

    .composer-pill {
        box-sizing: border-box;
        min-height: 40px;
    }

    .surface-card {
        background-color: rgb(var(--v-theme-surface));
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
        box-sizing: border-box;
    }

    .messages-scroll-area {
        box-sizing: border-box;
        flex: 1 1 0;
        min-height: 0;
        overflow-y: auto;

        :deep(.v-sheet) {
            padding-top: 6px !important;
            padding-bottom: 6px !important;
        }

        :deep(p) {
            margin-top: 0;
            margin-bottom: 0;
        }
    }
</style>