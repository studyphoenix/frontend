<script setup lang="ts">
    import '@vue-flow/core/dist/style.css';
    import type {
        NodeMouseEvent,
        VueFlowStore
    } from '@vue-flow/core';
    import {
        computed,
        nextTick,
        ref,
        watch
    } from 'vue';
    import {
        useRouter
    } from 'vue-router';
    import CreateSubjectDialog from '@/components/subjects/CreateSubjectDialog.vue';
    import GenerateTechTreeDialog from '@/components/techtree/GenerateTechTreeDialog.vue';
    import type {
        ModelSubtopic
    } from '@/ts/types/api';
    import SideBar from '@/components/SideBar.vue';
    import SubjectAssetsDialog from '@/components/techtree/SubjectAssetsDialog.vue';
    import SubtopicDetailPopup from '@/components/techtree/SubtopicDetailPopup.vue';
    // A/B test
    import StudyTaskPromptDialog from '@/components/techtree/StudyTaskPromptDialog.vue';
    import TechTreeNode from '@/components/techtree/TechTreeNode.vue';
    import UpdateTechTreeDialog from '@/components/techtree/UpdateTechTreeDialog.vue';
    import {
        VueFlow
    } from '@vue-flow/core';
    import {
        buildTechTreeGraph
    } from '@/ts/util/techtree-layout';
    import {
        useStateStore
    } from '@/stores/statestore';
    import {
        useSubjectAssets
    } from '@/composables/subject-assets';
    import {
        useTechTree
    } from '@/composables/techtree';
    import {
        useTechTreeUpdate
    } from '@/composables/techtree-update';

    // props for A/B test dialog
    const props = withDefaults( defineProps<{
        'subtopic_format'?: 'tech-tree' | 'naive-list';
        'subtopic_title'?: string;
    }>(), {
        'subtopic_format': 'tech-tree',
        'subtopic_title': '[Subtopic title]'
    } );
    const router = useRouter();
    const stateStore = useStateStore();
    const {
        subjectAssets,
        fetchSubjectAssets
    } = useSubjectAssets();
    const {
        subtopics,
        loading,
        error,
        fetchTechTree,
        bulkCreateTechTree
    } = useTechTree();
    const {
        appendTechTreeBranches
    } = useTechTreeUpdate( {
        subtopics,
        error,
        fetchTechTree
    } );
    const graph = computed( () => buildTechTreeGraph( subtopics.value ) );
    const flowInstance = ref<VueFlowStore | null>( null );
    const selectedSubtopic = ref<ModelSubtopic | null>( null );
    // A/B test
    const studyTaskPromptOpen = ref( import.meta.env.VITE_ENABLE_AB_TEST === 'true' );
    const popupOpen = ref( false );
    const createSubjectDialogOpen = ref( false );
    const generateDialogOpen = ref( false );
    const updateDialogOpen = ref( false );
    const recentSubjectAssetNames = ref<string[]>( [] );
    const subjectAssetsDialogOpen = ref( false );
    const selectedSubjectItem = computed( () => {
        return stateStore.subjects.find( s => s.id === stateStore.selectedSubject ) ?? null;
    } );

    const handleFlowInit = ( instance: VueFlowStore ) => {
        flowInstance.value = instance;
    };

    const handleNodeClick = ( {
        node
    }: NodeMouseEvent ) => {
        const subtopic = node.data?.subtopic as ModelSubtopic | undefined;

        if ( !subtopic ) {
            return;
        }

        selectedSubtopic.value = subtopic;
        stateStore.selectedSubtopic = subtopic.id;
        popupOpen.value = true;
    };

    const handleFitView = () => {
        flowInstance.value?.fitView( {
            'padding': 0.2
        } );
    };

    const handleTreeUpdated = async () => {
        await nextTick();
        requestAnimationFrame( () => {
            handleFitView();
        } );
    };

    const loadSelectedSubject = async ( subjectId: number ) => {
        if ( !Number.isFinite( subjectId ) || subjectId <= 0 ) {
            return;
        }

        localStorage.setItem( 'sp-selected-subject', String( subjectId ) );
        await Promise.all( [
            fetchTechTree( subjectId ),
            fetchSubjectAssets( subjectId )
        ] );
    };

    const openCreateSubjectDialog = () => {
        createSubjectDialogOpen.value = true;
    };

    const openUpdateTreeDialog = ( newAssetNames: string[] = [] ) => {
        recentSubjectAssetNames.value = newAssetNames;
        updateDialogOpen.value = true;
    };

    const handleStudyTaskStart = ( format: 'tech-tree' | 'naive-list' ) => {
        if ( format === 'naive-list' ) {
            router.push( {
                'name': 'naive-list',
                'query': {
                    'taskStarted': 'true',
                    'subtopic_title': props.subtopic_title
                }
            } );
        }
    };

    watch( () => stateStore.selectedSubject, subjectId => {
        loadSelectedSubject( subjectId );
    } );

    const init = async () => {
        await stateStore.fetchSubjects();

        const hasValidSelection = stateStore.subjects.some( s => s.id === stateStore.selectedSubject );

        if ( !hasValidSelection && stateStore.subjects.length > 0 ) {
            stateStore.selectedSubject = stateStore.subjects[0].id;
        } else if ( hasValidSelection && Number.isFinite( stateStore.selectedSubject ) && stateStore.selectedSubject > 0 ) {
            await loadSelectedSubject( stateStore.selectedSubject );
        }
    };

    init();
</script>

<template>
    <v-container class="techtree-page fill-height d-flex flex-column align-stretch pa-6" fluid>
        <SideBar />

        <div class="tree-shell">
            <div class="tree-header d-flex align-center justify-space-between ga-4 flex-wrap px-5 py-3">
                <div class="min-width-0">
                    <h1 class="text-h6 font-weight-bold text-truncate">
                        {{ selectedSubjectItem?.name ?? 'Tech Tree' }}
                    </h1>
                </div>

                <div v-if="stateStore.subjects.length > 0" class="d-flex align-center ga-2">
                    <v-select
                        v-model="stateStore.selectedSubject"
                        density="compact"
                        hide-details
                        item-title="name"
                        item-value="id"
                        :items="stateStore.subjects"
                        label="Subject"
                        max-width="260"
                        min-width="200"
                        variant="outlined"
                    />
                    <v-btn
                        class="header-action-btn"
                        color="on-surface"
                        height="40"
                        prepend-icon="mdi-plus"
                        variant="outlined"
                        @click="openCreateSubjectDialog"
                    >
                        New Subject
                    </v-btn>
                    <v-btn
                        v-if="selectedSubjectItem"
                        class="header-action-btn"
                        color="on-surface"
                        height="40"
                        prepend-icon="mdi-folder-outline"
                        variant="outlined"
                        @click="subjectAssetsDialogOpen = true"
                    >
                        Subject Assets
                        <span
                            v-if="subjectAssets.length > 0"
                            class="text-caption text-medium-emphasis ml-1"
                        >
                            ({{ subjectAssets.length }})
                        </span>
                    </v-btn>
                    <v-btn
                        v-if="selectedSubjectItem && graph.nodes.length > 0"
                        class="header-action-btn"
                        color="on-surface"
                        height="40"
                        prepend-icon="mdi-auto-fix"
                        variant="outlined"
                        @click="openUpdateTreeDialog()"
                    >
                        Update Tree
                    </v-btn>
                </div>
            </div>

            <div class="tree-canvas">
                <div v-if="loading" class="d-flex align-center justify-center fill-height">
                    <v-progress-circular indeterminate />
                </div>

                <v-alert
                    v-else-if="error || stateStore.subjectsError"
                    :icon="false"
                    type="error"
                    variant="tonal"
                >
                    {{ error || stateStore.subjectsError }}
                </v-alert>

                <div
                    v-else-if="stateStore.subjects.length === 0"
                    class="d-flex flex-column align-center justify-center fill-height ga-3 text-medium-emphasis"
                >
                    <span>No subjects found yet. Create a subject first.</span>
                    <v-btn
                        color="on-surface"
                        prepend-icon="mdi-plus"
                        variant="outlined"
                        @click="openCreateSubjectDialog"
                    >
                        Create Subject
                    </v-btn>
                </div>

                <div
                    v-else-if="graph.nodes.length === 0"
                    class="d-flex flex-column align-center justify-center fill-height ga-3 text-medium-emphasis"
                >
                    <span>No subtopics found for this subject yet.</span>
                    <v-btn
                        color="primary"
                        prepend-icon="mdi-auto-fix"
                        variant="tonal"
                        @click="generateDialogOpen = true"
                    >
                        Generate with AI
                    </v-btn>
                </div>

                <VueFlow
                    v-else
                    :key="stateStore.selectedSubject"
                    :edges="graph.edges"
                    :elements-selectable="false"
                    fit-view-on-init
                    :max-zoom="1.5"
                    :min-zoom="0.3"
                    :nodes="graph.nodes"
                    :nodes-connectable="false"
                    :nodes-draggable="false"
                    :zoom-on-double-click="false"
                    @init="handleFlowInit"
                    @node-click="handleNodeClick"
                >
                    <template #node-tech-node="nodeProps">
                        <TechTreeNode :subtopic="nodeProps.data.subtopic" />
                    </template>
                </VueFlow>

                <div
                    v-if="graph.nodes.length > 0"
                    class="canvas-legend d-flex align-center ga-4 px-3 py-1 text-caption text-medium-emphasis"
                >
                    <div class="d-flex align-center ga-1">
                        <v-icon
                            color="success"
                            icon="mdi-check-circle"
                            size="14"
                        />
                        <span>Completed</span>
                    </div>

                    <div class="d-flex align-center ga-1">
                        <span class="legend-dot bg-primary"></span>
                        <span>In Progress</span>
                    </div>

                    <div class="d-flex align-center ga-1">
                        <span class="legend-dot bg-surface-variant"></span>
                        <span>Not Started</span>
                    </div>
                </div>

                <div v-if="graph.nodes.length > 0" class="canvas-controls d-flex align-center pa-1">
                    <v-btn
                        density="compact"
                        icon="mdi-crosshairs-gps"
                        size="small"
                        title="Recenter view"
                        variant="text"
                        @click="handleFitView"
                    />
                </div>
            </div>
        </div>

        <SubtopicDetailPopup
            v-model="popupOpen"
            :subject-id="stateStore.selectedSubject"
            :subtopic="selectedSubtopic"
        />

        <!-- A/B test -->
        <StudyTaskPromptDialog
            v-model="studyTaskPromptOpen"
            :subject_title="selectedSubjectItem?.name ?? 'your subject'"
            :subtopic_title="props.subtopic_title"
            :subtopic_format="props.subtopic_format"
            @start="handleStudyTaskStart"
        />

        <CreateSubjectDialog v-model="createSubjectDialogOpen" />

        <SubjectAssetsDialog
            v-model="subjectAssetsDialogOpen"
            :has-subtopics="graph.nodes.length > 0"
            :subject="selectedSubjectItem"
            @update-tree="openUpdateTreeDialog"
        />

        <GenerateTechTreeDialog
            v-model="generateDialogOpen"
            :bulk-create-tech-tree="bulkCreateTechTree"
            :external-error="error"
            :subject="selectedSubjectItem"
        />

        <UpdateTechTreeDialog
            v-model="updateDialogOpen"
            :append-tech-tree-branches="appendTechTreeBranches"
            :existing-subtopics="subtopics"
            :external-error="error"
            :new-asset-names="recentSubjectAssetNames"
            :subject="selectedSubjectItem"
            :subject-assets="subjectAssets"
            @open-subject-assets="subjectAssetsDialogOpen = true"
            @updated="handleTreeUpdated"
        />
    </v-container>
</template>

<style scoped lang="scss">
    .techtree-page {
        height: 100dvh;
        flex-wrap: nowrap;
    }

    .tree-shell {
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

    .tree-header {
        border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));

        .header-action-btn {
            border-color: rgba(var(--v-border-color), 0.38);

            &:hover {
                border-color: rgba(var(--v-border-color), 0.87);
            }
        }
    }

    .tree-canvas {
        width: 100%;
        flex: 1 1 0;
        min-height: 400px;
        position: relative;
        background-color: rgb(var(--v-theme-surface));
        background-image: radial-gradient(rgba(var(--v-theme-on-surface), 0.12) 1px, transparent 1px);
        background-size: 24px 24px;
        overflow: hidden;

        .canvas-legend {
            position: absolute;
            bottom: 12px;
            left: 12px;
            z-index: 10;
            background: rgba(var(--v-theme-surface), 0.88);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
            border-radius: 6px;
        }

        .canvas-controls {
            position: absolute;
            bottom: 12px;
            right: 12px;
            z-index: 10;
            background: rgba(var(--v-theme-surface), 0.88);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
            border-radius: 6px;
        }

        .legend-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            display: inline-block;
        }
    }
</style>
