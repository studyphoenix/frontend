<script setup lang="ts">
    import type {
        ModelChatMessage
    } from '@/ts/types/api';

    defineEmits<{
        ( e: 'del', id: number ): void;
    }>();

    const props = defineProps<{
        'messages': ModelChatMessage[];
        'deletable'?: boolean;
    }>();
</script>

<template>
    <div class="d-flex flex-column">
        <div
            v-for="x in props.messages"
            :key="x.id"
            class="d-flex flex-column"
            :value="[x.userMessage, x.modelMessage, x.updatedAt, x.summary]"
        >
            <v-sheet
                class="chat-bubble pa-3 rounded-lg mb-3 align-self-end position-relative"
                color="primary"
            >
                <v-btn
                    v-if="props.deletable !== false"
                    aria-label="Delete message"
                    class="delete-btn position-absolute text-error"
                    color="surface"
                    height="24"
                    icon="mdi-trash-can-outline"
                    size="x-small"
                    variant="elevated"
                    width="24"
                    @click="$emit('del', x.id)"
                />
                <p class="message-text text-body-2">
                    {{ x.userMessage }}
                </p>
            </v-sheet>
            <v-sheet
                class="chat-bubble assistant-bubble pa-3 rounded-lg mb-4 align-self-start"
            >
                <p class="message-text text-body-2">
                    {{ x.modelMessage }}
                </p>
            </v-sheet>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .chat-bubble {
        max-width: 78ch;
        word-wrap: break-word;
    }

    .assistant-bubble {
        background-color: rgba(var(--v-theme-on-surface), 0.08);
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    }

    .delete-btn {
        top: -10px;
        right: -10px;
    }

    .message-text {
        margin: 0;
        white-space: pre-line;
    }
</style>