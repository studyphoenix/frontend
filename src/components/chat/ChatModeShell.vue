<script setup lang="ts">
    import {
        computed
    } from 'vue';
    import {
        getChatModeMeta
    } from '@/ts/util/chat-modes';

    const props = defineProps<{
        'mode': 1 | 2 | 3;
        'title': string;
    }>();
    const modeMeta = computed( () => getChatModeMeta( props.mode ) );
</script>

<template>
    <div class="chat-mode-shell">
        <header class="chat-mode-header d-flex align-center justify-space-between ga-4 flex-wrap px-5 py-3 flex-shrink-0">
            <div class="d-flex align-center ga-3 min-w-0">
                <v-btn
                    aria-label="Back to Tech Tree"
                    class="header-action-btn flex-shrink-0"
                    color="on-surface"
                    height="40"
                    icon="mdi-arrow-left"
                    title="Back to Tech Tree"
                    to="/techtree"
                    variant="outlined"
                    width="40"
                />

                <div class="min-w-0">
                    <div class="d-flex align-center ga-1 text-caption text-medium-emphasis">
                        <v-icon
                            color="primary"
                            :icon="modeMeta.icon"
                            size="14"
                        />
                        <span>{{ modeMeta.label }} Mode</span>
                    </div>

                    <h1 class="text-h6 font-weight-bold text-truncate">
                        {{ props.title }}
                    </h1>
                </div>
            </div>

            <div
                v-if="$slots.actions"
                class="chat-mode-actions d-flex align-center ga-3 flex-wrap"
            >
                <slot name="actions" />
            </div>
        </header>

        <div class="chat-mode-body d-flex flex-column flex-grow-1">
            <slot />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .chat-mode-shell {
        width: 100%;
        flex: 1 1 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        border-radius: 8px;
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
        background-color: rgb(var(--v-theme-surface));
        overflow: hidden;
    }

    .chat-mode-header {
        background-color: rgb(var(--v-theme-surface));
        border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));

        :deep(.v-btn--variant-outlined) {
            border-color: rgba(var(--v-border-color), 0.38);

            &:hover {
                border-color: rgba(var(--v-border-color), 0.87);
            }
        }
    }

    .chat-mode-body {
        min-height: 0;
        overflow: hidden;
        background-color: rgb(var(--v-theme-background));

        :deep(.split-view-element) {
            overflow: hidden;
            height: calc(100% - 10px);
        }
    }
</style>
