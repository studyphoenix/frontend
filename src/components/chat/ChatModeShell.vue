<script setup lang="ts">
    const props = defineProps<{
        'title': string;
        'subtitle'?: string;
    }>();
</script>

<template>
    <div class="chat-mode-shell">
        <header class="chat-mode-header d-flex align-center justify-space-between ga-4 flex-wrap px-5 py-3 flex-shrink-0">
            <div class="chat-mode-header__left d-flex align-center ga-4">
                <v-btn
                    aria-label="Back to Tech Tree"
                    class="flex-shrink-0"
                    color="on-surface"
                    height="40"
                    icon="mdi-arrow-left"
                    title="Back to Tech Tree"
                    to="/techtree"
                    variant="outlined"
                    width="40"
                />

                <div class="chat-mode-header__titles d-flex flex-column justify-center">
                    <h1 class="chat-mode-header__title text-truncate">
                        {{ props.title }}
                    </h1>

                    <div
                        v-if="props.subtitle"
                        class="chat-mode-header__subtitle text-truncate"
                    >
                        {{ props.subtitle }}
                    </div>
                </div>
            </div>

            <div
                v-if="$slots.actions"
                class="chat-mode-header__actions d-flex align-center ga-4 flex-wrap"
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
        min-height: 64px;
        background-color: rgb(var(--v-theme-surface));
        border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));

        &__left {
            flex: 1 1 0;
            min-width: 0;
        }

        &__titles {
            min-width: 0;
            gap: 2px;
        }

        &__title {
            margin: 0;
            font-size: 1.0625rem;
            font-weight: 700;
            line-height: 1.25;
            letter-spacing: -0.01em;
        }

        &__subtitle {
            margin: 0;
            font-size: 0.8125rem;
            line-height: 1.2;
            color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
        }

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

        :deep(.split-view > .split-view-element) {
            overflow: hidden;
            height: calc(100% - 10px);
        }
    }
</style>
