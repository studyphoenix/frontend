<script setup lang="ts">
    import {
        computed,
        onMounted,
        onUnmounted,
        ref,
        watch
    } from 'vue';
    import {
        useRoute
    } from 'vue-router';
    import {
        assetsList,
        loadAssets,
        openAssetManager
    } from '@/composables/asset-manager';
    import {
        useSubjectAssets
    } from '@/composables/subject-assets';
    import DetectiveChatPane from '@/components/chat/DetectiveChatPane.vue';
    import ProfessorAssetPanel from '@/components/chat/ProfessorAssetPanel.vue';
    import SplitView from '@/components/custom-ui-elements/SplitView.vue';

    const props = defineProps<{
        'chatId': number | null;
        'chatName': string;
    }>();
    const route = useRoute();
    const showAssetPane = ref( true );
    const selectedAssetId = ref<number | null>( null );
    const subjectId = computed( () => {
        const raw = Number( route.query.subjectId );

        return Number.isFinite( raw ) && raw > 0 ? raw : null;
    } );
    const {
        subjectAssets,
        fetchSubjectAssets,
        associateAssetToSubject
    } = useSubjectAssets();
    const displayedAssets = computed( () => {
        return subjectAssets.value.length > 0 ? subjectAssets.value : assetsList.value;
    } );
    const selectedAsset = computed( () => {
        return displayedAssets.value.find( a => a.id === selectedAssetId.value ) ?? null;
    } );

    const openSelector = () => {
        openAssetManager( 'select', {
            'disabledIds': subjectAssets.value.map( a => a.id )
        } );
    };

    const handleAssetSelected = async ( ev: Event ) => {
        const assetId = ( ev as CustomEvent<number> ).detail;

        if ( typeof assetId !== 'number' ) {
            return;
        }

        if ( subjectId.value ) {
            await associateAssetToSubject( subjectId.value, assetId );
        }

        selectedAssetId.value = assetId;
    };

    watch( displayedAssets, list => {
        if ( list.length === 0 ) {
            selectedAssetId.value = null;
        } else if ( !list.some( a => a.id === selectedAssetId.value ) ) {
            selectedAssetId.value = list[0].id;
        }
    }, {
        'immediate': true
    } );

    watch( subjectId, id => {
        if ( id ) {
            fetchSubjectAssets( id );
        }
    }, {
        'immediate': true
    } );

    onMounted( () => {
        loadAssets();
        document.addEventListener( 'studyphoenix:assets:select', handleAssetSelected );
    } );

    onUnmounted( () => {
        document.removeEventListener( 'studyphoenix:assets:select', handleAssetSelected );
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

            <div class="d-flex align-center ga-2">
                <v-btn
                    v-if="showAssetPane"
                    color="primary"
                    density="compact"
                    prepend-icon="mdi-folder-plus-outline"
                    size="small"
                    variant="tonal"
                    @click="openSelector"
                >
                    Add Materials
                </v-btn>

                <v-btn
                    color="on-surface"
                    density="compact"
                    :prepend-icon="showAssetPane ? 'mdi-eye-off-outline' : 'mdi-file-document-outline'"
                    size="small"
                    variant="outlined"
                    @click="showAssetPane = !showAssetPane"
                >
                    {{ showAssetPane ? 'Hide Materials' : 'Show Materials' }}
                </v-btn>
            </div>
        </div>

        <div class="split-wrapper d-flex w-100">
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
                    <ProfessorAssetPanel :assets="displayedAssets" />
                </template>
            </SplitView>

            <DetectiveChatPane
                v-else
                class="w-100"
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

    .split-wrapper {
        :deep(.asset-panel) {
            padding-top: 0 !important;
            padding-right: 0 !important;
        }
    }

</style>

