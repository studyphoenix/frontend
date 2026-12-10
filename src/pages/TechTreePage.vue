<script setup lang="ts">
    import '@vue-flow/core/dist/style.css';
    import type {
        ControllerCreatedResponse,
        ModelSubtopic
    } from '@/ts/types/api';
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
    import CreateSubjectDialog from '@/components/subjects/CreateSubjectDialog.vue';
    import GenerateTechTreeDialog from '@/components/techtree/GenerateTechTreeDialog.vue';
    import SideBar from '@/components/SideBar.vue';
    import SubjectAssetsDialog from '@/components/techtree/SubjectAssetsDialog.vue';
    import SubtopicDetailPopup from '@/components/techtree/SubtopicDetailPopup.vue';
    import TechTreeNode from '@/components/techtree/TechTreeNode.vue';
    import UpdateTechTreeDialog from '@/components/techtree/UpdateTechTreeDialog.vue';
    import {
        VueFlow
    } from '@vue-flow/core';
    import {
        buildTechTreeGraph
    } from '@/ts/util/techtree-layout';
    import logger from '@/ts/logger';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';
    import {
        useRouter
    } from 'vue-router';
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

    const props = withDefaults( defineProps<{
        'subjectSelectorDisabled'?: boolean;
        'subjectsPreloaded'?: boolean;
    }>(), {
        'subjectSelectorDisabled': false,
        'subjectsPreloaded': false
    } );
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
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
    const popupOpen = ref( false );
    const createSubjectDialogOpen = ref( false );
    const generateDialogOpen = ref( false );
    const updateDialogOpen = ref( false );
    const recentSubjectAssetNames = ref<string[]>( [] );
    const subjectAssetsDialogOpen = ref( false );
    const startingFlashcardSession = ref( false );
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
        logger.logSubtopicOpened( 'tech-tree', subtopic.id );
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

    const startSubjectFlashcardSession = async () => {
        const subject = selectedSubjectItem.value;

        if ( !subject || startingFlashcardSession.value ) {
            return;
        }

        const rawName = `${ subject.name } Flashcards`.replace( /[^\x20-\x7E]/g, '' ).trim();
        const sessionName = ( rawName.length >= 3 ? rawName : 'Flashcard Session' ).slice( 0, 100 );

        startingFlashcardSession.value = true;

        try {
            let chatId = Date.now();

            if ( !isBackendless ) {
                try {
                    const createRes = await request.put(
                        '/chats/create',
                        JSON.stringify( {
                            'name': sessionName,
                            'mode': 2
                        } )
                    );

                    if ( createRes.ok ) {
                        const created = await createRes.json() as ControllerCreatedResponse;

                        chatId = created.id;
                    }
                } catch { /* fall back to local session ID */ }
            }

            await router.push( {
                'name': 'chat',
                'params': {
                    'id': String( chatId )
                },
                'query': {
                    'name': sessionName,
                    'mode': '2',
                    'subjectId': String( subject.id ),
                    'scope': 'subject'
                }
            } );
        } finally {
            startingFlashcardSession.value = false;
        }
    };

    watch( () => stateStore.selectedSubject, subjectId => {
        loadSelectedSubject( subjectId );
    } );

    const init = async () => {
        if ( !props.subjectsPreloaded ) {
            await stateStore.fetchSubjects();
        }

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

                <div v-if="stateStore.subjects.length > 0" class="d-flex align-center ga-2 flex-wrap">
                    <v-select
                        v-model="stateStore.selectedSubject"
                        :disabled="props.subjectSelectorDisabled"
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
                    <v-btn
                        v-if="selectedSubjectItem && graph.nodes.length > 0"
                        class="header-action-btn"
                        color="on-surface"
                        height="40"
                        :loading="startingFlashcardSession"
                        prepend-icon="mdi-cards-outline"
                        variant="outlined"
                        @click="startSubjectFlashcardSession"
                    >
                        Flashcard Session
                    </v-btn>
                </div>
            </div>

            <div class="tree-canvas">
                <div v-if="loading" class="d-flex align-center justify-center fill-height">
                    <v-progress-circular indeterminate />
                </div>

                <v-alert
                    v-else-if="error || stateStore.subjectsError"
                    class="ma-4"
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
                        color="primary"
                        prepend-icon="mdi-plus"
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
                        color="on-surface"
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
        background-color: rgb(var(--v-theme-surface));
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
        background-color: rgb(var(--v-theme-background));
        background-image:
            radial-gradient(rgba(var(--v-theme-on-surface), 0.16) 1px, transparent 1px),
            radial-gradient(ellipse 70% 50% at 50% 14%, rgba(var(--v-theme-on-surface), 0.05), transparent 72%),
            radial-gradient(ellipse 60% 45% at 85% 88%, rgba(var(--v-theme-secondary), 0.09), transparent 70%),
            radial-gradient(ellipse 55% 45% at 15% 85%, rgba(var(--v-theme-on-surface), 0.03), transparent 70%);
        background-size: 24px 24px, 100% 100%, 100% 100%, 100% 100%;
        box-shadow: inset 0 6px 18px rgba(var(--v-shadow-color), 0.16);
        overflow: hidden;

        .canvas-legend {
            position: absolute;
            bottom: 12px;
            left: 12px;
            z-index: 10;
            background: rgba(var(--v-theme-surface), 0.85);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
            border-radius: 8px;
            box-shadow: 0 4px 14px rgba(var(--v-shadow-color), 0.2);
        }

        .canvas-controls {
            position: absolute;
            bottom: 12px;
            right: 12px;
            z-index: 10;
            background: rgba(var(--v-theme-surface), 0.85);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
            border-radius: 8px;
            box-shadow: 0 4px 14px rgba(var(--v-shadow-color), 0.2);
        }

        .legend-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            display: inline-block;
        }
    }
</style>
