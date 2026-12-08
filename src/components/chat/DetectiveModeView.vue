<script setup lang="ts">
    import {
        computed, ref
    } from 'vue';
    import {
        useRoute
    } from 'vue-router';
    import SplitView from '@/components/custom-ui-elements/SplitView.vue';
    import DetectiveAssetPane from '@/components/chat/DetectiveAssetPane.vue';
    import DetectiveChatPane from '@/components/chat/DetectiveChatPane.vue';
    import type {
        ModelAsset
    } from '@/ts/types/api';

    const props = defineProps<{
        'chatId': number | null;
        'chatName': string;
    }>();
    const route = useRoute();
    const selectedAsset = ref<ModelAsset | null>( null );
    const showAssetPane = ref( true );
    const subjectId = computed( () => {
        const raw = Number( route.query.subjectId );

        return Number.isFinite( raw ) && raw > 0 ? raw : null;
    } );
</script>

<template>
    <div class="detective-mode d-flex flex-column w-100">
        <div class="d-flex align-center justify-space-between w-100 mb-2 ga-2 flex-shrink-0">
            <div class="d-flex align-center ga-2 min-w-0">
                <v-btn
                    aria-label="Back to Tech Tree"
                    color="on-surface"
                    density="compact"
                    icon="mdi-arrow-left"
                    size="small"
                    title="Back to Tech Tree"
                    to="/techtree"
                    variant="outlined"
                />
                <span class="text-subtitle-2 font-weight-bold text-truncate">{{ props.chatName }}</span>
                <span class="text-caption text-medium-emphasis">· Detective</span>
            </div>

            <v-btn
                density="compact"
                :prepend-icon="showAssetPane ? 'mdi-eye-off-outline' : 'mdi-file-document-outline'"
                size="small"
                variant="tonal"
                @click="showAssetPane = !showAssetPane"
            >
                {{ showAssetPane ? 'Hide Asset' : 'Show Asset' }}
            </v-btn>
        </div>

        <div class="split-wrapper">
            <SplitView v-if="showAssetPane" :max-split="75" :min-split="25">
                <template #left>
                    <DetectiveChatPane
                        class="pr-2"
                        :chat-id="props.chatId"
                        :chat-name="props.chatName"
                        :selected-asset="selectedAsset"
                    />
                </template>

                <template #right>
                    <DetectiveAssetPane v-model:selected-asset="selectedAsset" :subject-id="subjectId" />
                </template>
            </SplitView>

            <DetectiveChatPane
                v-else
                :chat-id="props.chatId"
                :chat-name="props.chatName"
                :selected-asset="selectedAsset"
            />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .detective-mode {
        box-sizing: border-box;
        height: 100%;
        min-height: 0;
        overflow: hidden;
    }

    .split-wrapper {
        box-sizing: border-box;
        flex: 1 1 0;
        min-height: 0;
        overflow: hidden;

        :deep(.split-view),
        :deep(.split-view-element) {
            box-sizing: border-box;
            height: 100%;
            min-height: 0;
            overflow: hidden;
        }
    }
</style>