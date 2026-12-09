<script setup lang="ts">
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import {
        useRoute
    } from 'vue-router';
    import SideBar from '@/components/SideBar.vue';
    import StudyTaskPromptDialog from '@/components/techtree/StudyTaskPromptDialog.vue';
    import SubtopicDetailPopup from '@/components/techtree/SubtopicDetailPopup.vue';
    import {
        useStateStore
    } from '@/stores/statestore';
    import type {
        ModelSubtopic
    } from '@/ts/types/api';
    import {
        buildTechTreeGraph
    } from '@/ts/util/techtree-layout';
    import {
        useTechTree
    } from '@/composables/techtree';

    const route = useRoute();
    const stateStore = useStateStore();
    const {
        subtopics,
        loading,
        error,
        fetchTechTree
    } = useTechTree();
    const selectedSubtopic = ref<ModelSubtopic | null>( null );
    const popupOpen = ref( false );
    const studyTaskPromptOpen = ref(
        import.meta.env.VITE_ENABLE_AB_TEST === 'true' && route.query.taskStarted !== 'true'
    );
    const subtopicTitle = computed( () => {
        return typeof route.query.subtopic_title === 'string'
            ? route.query.subtopic_title
            : '[Subtopic title]';
    } );
    const selectedSubjectItem = computed( () => {
        return stateStore.subjects.find( subject => subject.id === stateStore.selectedSubject ) ?? null;
    } );
    const listItems = computed( () => {
        const graph = buildTechTreeGraph( subtopics.value );
        const subtopicsById = new Map<number, ModelSubtopic>();
        const prerequisiteIdsBySubtopic = new Map<number, number[]>();

        for ( const node of graph.nodes ) {
            const subtopic = node.data?.subtopic as ModelSubtopic | undefined;

            if ( subtopic ) {
                subtopicsById.set( subtopic.id, subtopic );
            }
        }

        for ( const edge of graph.edges ) {
            const subtopicId = Number( edge.target );
            const prerequisiteIds = prerequisiteIdsBySubtopic.get( subtopicId ) ?? [];

            prerequisiteIds.push( Number( edge.source ) );
            prerequisiteIdsBySubtopic.set( subtopicId, prerequisiteIds );
        }

        return graph.nodes.flatMap( node => {
            const subtopic = node.data?.subtopic as ModelSubtopic | undefined;

            if ( !subtopic ) {
                return [];
            }

            const progressValue = Number( subtopic.progress );
            const progress = Number.isFinite( progressValue )
                ? Math.max( 0, Math.min( 100, progressValue ) )
                : 0;
            const isCompleted = progress >= 100;
            const isInProgress = progress > 0 && !isCompleted;

            return [ {
                'subtopic': subtopic,
                'prerequisites': ( prerequisiteIdsBySubtopic.get( subtopic.id ) ?? [] )
                    .map( id => subtopicsById.get( id ) )
                    .filter( ( item ): item is ModelSubtopic => item !== undefined ),
                'progress': progress,
                'progressColor': isCompleted ? 'success' : isInProgress ? 'primary' : 'surface-variant',
                'status': isCompleted ? 'Completed' : isInProgress ? 'In Progress' : 'Not Started'
            } ];
        } );
    } );

    const openSubtopic = ( subtopic: ModelSubtopic ) => {
        selectedSubtopic.value = subtopic;
        stateStore.selectedSubtopic = subtopic.id;
        popupOpen.value = true;
    };

    const loadSelectedSubject = async ( subjectId: number ) => {
        if ( !Number.isFinite( subjectId ) || subjectId <= 0 ) {
            return;
        }

        localStorage.setItem( 'sp-selected-subject', String( subjectId ) );
        await fetchTechTree( subjectId );
    };

    watch( () => stateStore.selectedSubject, subjectId => {
        loadSelectedSubject( subjectId );
    } );

    const init = async () => {
        await stateStore.fetchSubjects();

        const hasValidSelection = stateStore.subjects.some( subject => subject.id === stateStore.selectedSubject );

        if ( !hasValidSelection && stateStore.subjects.length > 0 ) {
            stateStore.selectedSubject = stateStore.subjects[0].id;
        } else if ( hasValidSelection && Number.isFinite( stateStore.selectedSubject ) && stateStore.selectedSubject > 0 ) {
            await loadSelectedSubject( stateStore.selectedSubject );
        }
    };

    init();
</script>

<template>
    <v-container class="naive-list-page fill-height d-flex flex-column align-stretch pa-6" fluid>
        <SideBar />

        <div class="list-shell">
            <header class="list-header d-flex align-center justify-space-between ga-4 flex-wrap px-5 py-3">
                <h1 class="text-h6 font-weight-bold text-truncate">
                    {{ selectedSubjectItem?.name ?? 'Subtopic List' }}
                </h1>

                <v-select
                    v-if="stateStore.subjects.length > 0"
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
            </header>

            <div class="list-content">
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
                    class="d-flex align-center justify-center fill-height text-medium-emphasis"
                >
                    No subjects found yet.
                </div>

                <div
                    v-else-if="listItems.length === 0"
                    class="d-flex align-center justify-center fill-height text-medium-emphasis"
                >
                    No subtopics found for this subject yet.
                </div>

                <v-list v-else class="subtopic-list pa-4" aria-label="Subtopics">
                    <v-tooltip
                        v-for="item in listItems"
                        :key="item.subtopic.id"
                        location="bottom"
                    >
                        <template #activator="{ props }">
                            <v-list-item
                                v-bind="props"
                                class="subtopic-row mb-2"
                                rounded="lg"
                                @click="openSubtopic( item.subtopic )"
                            >
                                <div class="d-flex flex-column ga-2 py-1">
                                    <div class="d-flex align-center justify-space-between ga-4">
                                        <span class="text-body-1 font-weight-medium">
                                            {{ item.subtopic.name }}
                                        </span>
                                        <div class="d-flex align-center ga-2 flex-shrink-0">
                                            <v-icon
                                                v-if="item.status === 'Completed'"
                                                color="success"
                                                icon="mdi-check-circle"
                                                size="18"
                                            />
                                            <span
                                                class="text-caption font-weight-medium"
                                                :class="{ 'text-primary': item.status === 'In Progress' }"
                                            >
                                                {{ item.status }}
                                            </span>
                                            <span
                                                v-if="item.status === 'In Progress'"
                                                class="text-caption font-weight-bold text-primary"
                                            >
                                                {{ Math.round( item.progress ) }}%
                                            </span>
                                        </div>
                                    </div>
                                    <v-progress-linear
                                        :color="item.progressColor"
                                        height="4"
                                        :model-value="item.progress"
                                        rounded
                                    />
                                </div>
                            </v-list-item>
                        </template>

                        <div class="prerequisite-tooltip">
                            <div class="text-subtitle-2 font-weight-bold mb-1">
                                Prerequisites
                            </div>
                            <div
                                v-if="item.prerequisites.length === 0"
                                class="text-body-2"
                            >
                                No prerequisites
                            </div>
                            <ul v-else class="prerequisite-list">
                                <li
                                    v-for="prerequisite in item.prerequisites"
                                    :key="prerequisite.id"
                                >
                                    {{ prerequisite.name }}
                                </li>
                            </ul>
                        </div>
                    </v-tooltip>
                </v-list>
            </div>
        </div>

        <SubtopicDetailPopup
            v-model="popupOpen"
            :subject-id="stateStore.selectedSubject"
            :subtopic="selectedSubtopic"
        />

        <StudyTaskPromptDialog
            v-model="studyTaskPromptOpen"
            :subject_title="selectedSubjectItem?.name ?? 'your subject'"
            :subtopic_title="subtopicTitle"
            subtopic_format="naive-list"
        />
    </v-container>
</template>

<style scoped lang="scss">
    @use '@/styles/naive-list-page.scss';
</style>
