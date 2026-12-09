<script setup lang="ts">
    import {
        computed,
        onMounted,
        onUnmounted,
        ref,
        watch
    } from 'vue';
    import {
        assetsList,
        loadAssets,
        openAssetManager
    } from '@/composables/asset-manager';
    import ChatModeShell from '@/components/chat/ChatModeShell.vue';
    import DetectiveChatPane from '@/components/chat/DetectiveChatPane.vue';
    import ProfessorAssetPanel from '@/components/chat/ProfessorAssetPanel.vue';
    import SplitView from '@/components/custom-ui-elements/SplitView.vue';
    import {
        useRoute
    } from 'vue-router';
    import {
        useSubjectAssets
    } from '@/composables/subject-assets';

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
    <ChatModeShell :mode="3" :title="props.chatName">
        <template #actions>
            <v-btn
                v-if="showAssetPane"
                color="primary"
                height="40"
                prepend-icon="mdi-folder-plus-outline"
                variant="tonal"
                @click="openSelector"
            >
                Add Materials
            </v-btn>

            <v-btn
                color="on-surface"
                height="40"
                :prepend-icon="showAssetPane ? 'mdi-dock-left' : 'mdi-file-document-outline'"
                variant="outlined"
                @click="showAssetPane = !showAssetPane"
            >
                {{ showAssetPane ? 'Hide Materials' : 'Show Materials' }}
                <span
                    v-if="!showAssetPane && displayedAssets.length > 0"
                    class="text-caption text-medium-emphasis ml-1"
                >
                    ({{ displayedAssets.length }})
                </span>
            </v-btn>
        </template>

        <div class="detective-body flex-grow-1 overflow-hidden">
            <SplitView v-if="showAssetPane" :max-split="75" :min-split="25">
                <template #left>
                    <DetectiveChatPane
                        :chat-id="props.chatId"
                        :chat-name="props.chatName"
                        :selected-asset="selectedAsset"
                    />
                </template>

                <template #right>
                    <ProfessorAssetPanel :assets="displayedAssets" />
                </template>
            </SplitView>

            <div
                v-else
                class="h-100 mx-auto"
                style="max-width: 900px;"
            >
                <DetectiveChatPane
                    class="w-100"
                    :chat-id="props.chatId"
                    :chat-name="props.chatName"
                    :selected-asset="selectedAsset"
                />
            </div>
        </div>
    </ChatModeShell>
</template>

<style scoped lang="scss">
    .detective-body {
        min-height: 0;
    }
</style>

