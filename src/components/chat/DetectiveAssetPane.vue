<script setup lang="ts">
    import {
        computed,
        onMounted,
        onUnmounted,
        watch
    } from 'vue';
    import {
        assetsList,
        getAssetDownloadUrl,
        loadAssets,
        openAssetManager
    } from '@/composables/asset-manager';
    import {
        useSubjectAssets
    } from '@/composables/subject-assets';
    import type {
        ModelAsset
    } from '@/ts/types/api';

    const props = defineProps<{
        'subjectId': number | null;
    }>();
    const selectedAsset = defineModel<ModelAsset | null>( 'selectedAsset', {
        'default': null
    } );
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const {
        subjectAssets,
        loading,
        fetchSubjectAssets,
        associateAssetToSubject,
        deassociateAssetFromSubject
    } = useSubjectAssets();
    const displayedAssets = computed( () => {
        return subjectAssets.value.length > 0 ? subjectAssets.value : assetsList.value;
    } );
    const downloadUrl = computed( () => {
        if ( !selectedAsset.value || isBackendless ) {
            return '';
        }

        return getAssetDownloadUrl( selectedAsset.value.id );
    } );
    const isImage = computed( () => Boolean( selectedAsset.value?.mediaType.startsWith( 'image/' ) ) );
    const isPdf = computed( () => selectedAsset.value?.mediaType === 'application/pdf' );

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

        if ( props.subjectId ) {
            await associateAssetToSubject( props.subjectId, assetId );
        }

        const found = displayedAssets.value.find( a => a.id === assetId )
            ?? assetsList.value.find( a => a.id === assetId );

        if ( found ) {
            selectedAsset.value = found;
        }
    };

    const removeCurrentAsset = async () => {
        if ( !selectedAsset.value ) {
            return;
        }

        const idToRemove = selectedAsset.value.id;

        if ( props.subjectId ) {
            await deassociateAssetFromSubject( props.subjectId, idToRemove );
        }

        selectedAsset.value = displayedAssets.value.find( a => a.id !== idToRemove ) ?? null;
    };

    watch( displayedAssets, list => {
        if ( list.length > 0 && !selectedAsset.value ) {
            selectedAsset.value = list[0];
        }
    }, {
        'immediate': true
    } );

    watch( () => props.subjectId, id => {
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
    <div class="d-flex flex-column h-100 pl-2 pb-3">
        <v-sheet class="asset-card pa-3 flex-grow-1 d-flex flex-column" rounded="lg">
            <div class="d-flex align-center justify-space-between mb-3 ga-2 flex-wrap flex-shrink-0">
                <span class="text-subtitle-2 font-weight-bold">Asset</span>

                <div class="d-flex align-center ga-2">
                    <v-select
                        v-if="displayedAssets.length > 0"
                        v-model="selectedAsset"
                        density="compact"
                        hide-details
                        item-title="name"
                        :items="displayedAssets"
                        label="Active asset"
                        return-object
                        style="max-width: 190px;"
                        variant="outlined"
                    />

                    <v-btn
                        color="primary"
                        density="compact"
                        prepend-icon="mdi-folder-plus-outline"
                        size="small"
                        variant="tonal"
                        @click="openSelector"
                    >
                        Add Asset
                    </v-btn>
                </div>
            </div>

            <div v-if="loading" class="d-flex justify-center py-8">
                <v-progress-circular indeterminate />
            </div>

            <div v-else-if="selectedAsset" class="flex-grow-1 d-flex flex-column min-h-0">
                <div class="d-flex align-center justify-space-between mb-2 ga-2 flex-shrink-0">
                    <div class="min-w-0">
                        <div class="text-body-2 font-weight-medium text-truncate">
                            {{ selectedAsset.name }}
                        </div>
                        <div class="text-caption text-medium-emphasis">
                            {{ selectedAsset.mediaType }}
                        </div>
                    </div>

                    <div class="d-flex align-center ga-1 flex-shrink-0">
                        <v-btn
                            v-if="downloadUrl"
                            :href="downloadUrl"
                            icon="mdi-open-in-new"
                            size="x-small"
                            target="_blank"
                            title="Open in new tab"
                            variant="text"
                        />
                        <v-btn
                            v-if="props.subjectId"
                            icon="mdi-close"
                            size="x-small"
                            title="Detach asset"
                            variant="text"
                            @click="removeCurrentAsset"
                        />
                    </div>
                </div>

                <v-img
                    v-if="isImage && downloadUrl"
                    class="rounded border flex-grow-1"
                    contain
                    :src="downloadUrl"
                />

                <iframe
                    v-else-if="isPdf && downloadUrl"
                    class="pdf-frame rounded flex-grow-1 w-100"
                    :src="downloadUrl"
                    title="Asset PDF preview"
                ></iframe>

                <v-sheet
                    v-else
                    class="pa-4 rounded d-flex flex-column align-center justify-center flex-grow-1 text-center text-medium-emphasis"
                    variant="tonal"
                >
                    <v-icon class="mb-2" :icon="selectedAsset.icon || 'mdi-file-document-outline'" size="40" />
                    <div class="text-body-2 font-weight-medium mb-1">
                        {{ selectedAsset.name }}
                    </div>
                    <div class="text-caption">
                        {{ isBackendless ? 'Preview available when connected to backend.' : 'Preview not supported for this file type.' }}
                    </div>
                </v-sheet>
            </div>

            <div
                v-else
                class="d-flex flex-column align-center justify-center flex-grow-1 text-center text-medium-emphasis pa-4"
            >
                <v-icon class="mb-2" icon="mdi-file-document-outline" size="36" />
                <div class="text-body-2">
                    No asset selected yet.
                </div>
            </div>
        </v-sheet>
    </div>
</template>

<style scoped lang="scss">
    .asset-card {
        background-color: rgb(var(--v-theme-surface));
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
        box-sizing: border-box;
        min-height: 0;
    }

    .pdf-frame {
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
        min-height: 0;
    }
</style>