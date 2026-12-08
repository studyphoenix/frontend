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
                class="px-2 rounded-lg mb-4 align-self-end"
                color="primary"
                max-width="80ch"
                style="word-wrap: break-word;"
            >
                <v-btn
                    v-if="props.deletable !== false"
                    class="ma-n4 position-absolute"
                    color="secondary"
                    icon="mdi-trash-can"
                    width="24"
                    height="24"
                    @click="$emit('del', x.id)"
                />
                <p>{{ x.userMessage }}</p>
            </v-sheet>
            <v-sheet
                class="px-2 rounded-lg mb-4 align-self-start"
                color="secondary"
                max-width="80ch"
                style="word-wrap: break-word;"
            >
                <p>{{ x.modelMessage }}</p>
            </v-sheet>
        </div>
    </div>
</template>