<script setup lang="ts">
    import type {
        ExistingTechTreeEdge,
        ExistingTechTreeSubtopic,
        GeneratedTechTreeUpdate
    } from '@/ts/types/techtree-generation';
    import type {
        ModelAsset,
        ModelSubject,
        ModelSubtopic
    } from '@/ts/types/api';
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import {
        generateTechTreeUpdate
    } from '@/ts/ai/techtree-updater';
    import {
        isLlmMockEnabled
    } from '@/ts/ai/llm-client';

    const isOpen = defineModel<boolean>( {
        'default': false
    } );
    const props = defineProps<{
        'subject': ModelSubject | null;
        'existingSubtopics': ModelSubtopic[];
        'subjectAssets': ModelAsset[];
        'newAssetNames'?: string[];
        'appendTechTreeBranches': ( subjectId: number, update: GeneratedTechTreeUpdate ) => Promise<boolean>;
        'externalError'?: string | null;
    }>();
    const emit = defineEmits<{
        'updated': [];
        'open-subject-assets': [];
    }>();

    const handleOpenSubjectAssets = () => {
        isOpen.value = false;
        emit( 'open-subject-assets' );
    };

    const syllabusContext = ref( '' );
    const generating = ref( false );
    const saving = ref( false );
    const dialogError = ref<string | null>( null );
    const previewUpdate = ref<GeneratedTechTreeUpdate | null>( null );
    const usedMockPreview = ref( false );
    const mockMode = computed( () => isLlmMockEnabled() );
    const newAssetSet = computed( () => new Set( props.newAssetNames ?? [] ) );
    const existingGraphData = computed( () => {
        const subtopicMap = new Map<number, ExistingTechTreeSubtopic>();
        const edgeSet = new Set<string>();
        const edges: ExistingTechTreeEdge[] = [];

        const visit = ( item: ModelSubtopic ) => {
            if ( !subtopicMap.has( item.id ) ) {
                subtopicMap.set( item.id, {
                    'id': item.id,
                    'name': item.name,
                    'progress': item.progress
                } );
            }

            for ( const child of item.children ?? [] ) {
                const key = `${ item.id }->${ child.id }`;

                if ( !edgeSet.has( key ) ) {
                    edgeSet.add( key );
                    edges.push( {
                        'from': item.id,
                        'to': child.id
                    } );
                }

                visit( child );
            }
        };

        for ( const item of props.existingSubtopics ) {
            visit( item );
        }

        return {
            'subtopics': Array.from( subtopicMap.values() ),
            edges
        };
    } );
    const previewAdditions = computed( () => {
        if ( !previewUpdate.value ) {
            return [];
        }

        const existingNameById = new Map( existingGraphData.value.subtopics.map( st => [
            st.id,
            st.name
        ] ) );
        const newNameByTempId = new Map( previewUpdate.value.newSubtopics.map( st => [
            st.tempId,
            st.name
        ] ) );
        const parentsByTempId = new Map<number, string[]>();

        for ( const edge of previewUpdate.value.newEdges ) {
            const parentName = edge.fromExistingId !== undefined
                ? existingNameById.get( edge.fromExistingId )
                : newNameByTempId.get( edge.fromNewTempId ?? -1 );

            if ( parentName ) {
                parentsByTempId.set( edge.toNewTempId, [
                    ...parentsByTempId.get( edge.toNewTempId ) ?? [],
                    parentName
                ] );
            }
        }

        return previewUpdate.value.newSubtopics.map( st => ( {
            'tempId': st.tempId,
            'name': st.name,
            'parents': parentsByTempId.get( st.tempId ) ?? []
        } ) );
    } );

    watch( isOpen, open => {
        if ( open ) {
            syllabusContext.value = '';
            dialogError.value = null;
            previewUpdate.value = null;
            usedMockPreview.value = false;
        }
    } );

    const handleGenerate = async () => {
        if ( !props.subject ) {
            dialogError.value = 'Select a subject first.';

            return;
        }

        if ( props.subjectAssets.length === 0 ) {
            dialogError.value = 'Attach at least one subject asset before updating the tech tree.';

            return;
        }

        dialogError.value = null;
        generating.value = true;

        try {
            const result = await generateTechTreeUpdate( {
                'subjectName': props.subject.name,
                'existingSubtopics': existingGraphData.value.subtopics,
                'existingEdges': existingGraphData.value.edges,
                'assetNames': props.subjectAssets.map( asset => asset.name ),
                'newAssetNames': props.newAssetNames,
                'syllabusContext': syllabusContext.value
            } );

            previewUpdate.value = result.update;
            usedMockPreview.value = result.usedMock;
        } catch ( err ) {
            dialogError.value = err instanceof Error ? err.message : 'Failed to generate tech tree update.';
        } finally {
            generating.value = false;
        }
    };

    const handleSave = async () => {
        if ( !props.subject || !previewUpdate.value ) {
            return;
        }

        if ( previewUpdate.value.newSubtopics.length === 0 ) {
            isOpen.value = false;

            return;
        }

        dialogError.value = null;
        saving.value = true;

        try {
            const saved = await props.appendTechTreeBranches( props.subject.id, previewUpdate.value );

            if ( saved ) {
                emit( 'updated' );
                isOpen.value = false;
            } else {
                dialogError.value = props.externalError ?? 'Failed to append new tech tree branches.';
            }
        } finally {
            saving.value = false;
        }
    };
</script>

<template>
    <v-dialog
        v-model="isOpen"
        max-width="640"
    >
        <v-sheet
            class="pa-5"
            rounded="lg"
        >
            <div class="d-flex align-center justify-space-between ga-2 mb-2">
                <h3 class="text-h6 font-weight-bold">
                    Update Tech Tree
                </h3>

                <v-chip
                    v-if="mockMode || usedMockPreview"
                    color="primary"
                    size="small"
                    variant="tonal"
                >
                    Mock AI mode
                </v-chip>
            </div>

            <p class="text-body-2 text-medium-emphasis mb-4">
                Add new branches to {{ props.subject?.name ?? 'this subject' }} from subject assets.
                Existing {{ existingGraphData.subtopics.length }} subtopics, progress and chats stay unchanged.
            </p>

            <v-alert
                v-if="dialogError"
                class="mb-4"
                closable
                density="compact"
                :icon="false"
                type="error"
                variant="tonal"
                @click:close="dialogError = null"
            >
                {{ dialogError }}

                <template #close="{ props: closeProps }">
                    <v-btn
                        v-bind="closeProps"
                        color="error"
                    />
                </template>
            </v-alert>

            <div v-if="!previewUpdate">
                <v-alert
                    v-if="props.subjectAssets.length === 0"
                    class="mb-4"
                    density="compact"
                    :icon="false"
                    type="info"
                    variant="tonal"
                >
                    <div class="d-flex align-center justify-space-between ga-2 flex-wrap">
                        <span>
                            Attach at least one subject-level file in Subject Assets first to propose new branches.
                        </span>

                        <v-btn
                            color="primary"
                            prepend-icon="mdi-folder-outline"
                            size="small"
                            variant="tonal"
                            @click="handleOpenSubjectAssets"
                        >
                            Open Subject Assets
                        </v-btn>
                    </div>
                </v-alert>

                <div
                    v-else
                    class="mb-3"
                >
                    <div class="text-caption text-medium-emphasis mb-1">
                        Attached subject materials
                    </div>

                    <div class="d-flex flex-wrap ga-1">
                        <v-chip
                            v-for="asset in props.subjectAssets"
                            :key="asset.id"
                            :color="newAssetSet.has( asset.name ) ? 'primary' : undefined"
                            prepend-icon="mdi-file-document-outline"
                            size="small"
                            :variant="newAssetSet.has( asset.name ) ? 'tonal' : 'outlined'"
                        >
                            {{ asset.name }}
                            <span
                                v-if="newAssetSet.has( asset.name )"
                                class="ml-1 font-weight-bold"
                            >
                                (new)
                            </span>
                        </v-chip>
                    </div>
                </div>

                <v-textarea
                    v-model="syllabusContext"
                    density="compact"
                    label="Focus notes for new materials (optional)"
                    placeholder="Highlight specific chapters, new lectures or topics to branch out..."
                    rows="3"
                    variant="outlined"
                />

                <div class="d-flex justify-end ga-2 mt-4">
                    <v-btn
                        color="medium-emphasis"
                        variant="text"
                        @click="isOpen = false"
                    >
                        Cancel
                    </v-btn>

                    <v-btn
                        color="on-surface"
                        :disabled="props.subjectAssets.length === 0"
                        :loading="generating"
                        prepend-icon="mdi-auto-fix"
                        variant="tonal"
                        @click="handleGenerate"
                    >
                        Suggest New Branches
                    </v-btn>
                </div>
            </div>

            <div v-else>
                <v-alert
                    v-if="previewAdditions.length === 0"
                    class="mb-4"
                    density="compact"
                    :icon="false"
                    type="info"
                    variant="tonal"
                >
                    No new branches are needed. Your existing tech tree already covers the uploaded materials.
                </v-alert>

                <div
                    v-else
                    class="preview-scroll d-flex flex-column ga-2 mb-4"
                >
                    <div
                        v-for="node in previewAdditions"
                        :key="node.tempId"
                        class="preview-node px-3 py-2 rounded"
                    >
                        <div class="d-flex align-center justify-space-between ga-2">
                            <span class="text-body-2 font-weight-medium">
                                {{ node.name }}
                            </span>

                            <v-chip
                                color="primary"
                                size="x-small"
                                variant="tonal"
                            >
                                New
                            </v-chip>
                        </div>

                        <div
                            v-if="node.parents.length > 0"
                            class="text-caption text-medium-emphasis mt-1"
                        >
                            Attaches after: {{ node.parents.join( ', ' ) }}
                        </div>
                    </div>
                </div>

                <div class="d-flex justify-space-between ga-2">
                    <v-btn
                        color="medium-emphasis"
                        variant="text"
                        @click="previewUpdate = null"
                    >
                        Back
                    </v-btn>

                    <div class="d-flex ga-2">
                        <v-btn
                            color="medium-emphasis"
                            :loading="generating"
                            variant="outlined"
                            @click="handleGenerate"
                        >
                            Regenerate
                        </v-btn>

                        <v-btn
                            color="on-surface"
                            :loading="saving"
                            prepend-icon="mdi-check"
                            variant="tonal"
                            @click="handleSave"
                        >
                            {{ previewAdditions.length === 0 ? 'Done' : 'Add Branches' }}
                        </v-btn>
                    </div>
                </div>
            </div>
        </v-sheet>
    </v-dialog>
</template>

<style scoped lang="scss">
    .preview-scroll {
        max-height: 400px;
        overflow-y: auto;
    }

    .preview-node {
        background-color: rgba(var(--v-theme-on-surface), 0.06);
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    }
</style>
