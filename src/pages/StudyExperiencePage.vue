<!-- wrapper component that displays EITHER the list OR the tech tree -->
<script setup lang="ts">
    import {
        abTestInProgress,
        activeFormat,
        hasSeenTaskPromptForPhase,
        markTaskPromptSeen,
        studyPhase
    } from '@/ts/abtest';
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import AbTestQuestionnaireDialog from '@/components/techtree/AbTestQuestionnaireDialog.vue';
    import NaiveListPage from '@/pages/NaiveListPage.vue';
    import StudyTaskPromptDialog from '@/components/techtree/StudyTaskPromptDialog.vue';
    import TechTreePage from '@/pages/TechTreePage.vue';
    import {
        useStateStore
    } from '@/stores/statestore';


    const stateStore = useStateStore();
    const isLoadingSubjects = ref( true );
    const taskPromptOpen = ref( abTestInProgress.value && !hasSeenTaskPromptForPhase( studyPhase.value ) );
    const activePage = computed( () => {
        return activeFormat.value === 'naive-list' && abTestInProgress.value ? NaiveListPage : TechTreePage;
    } );

    watch( taskPromptOpen, ( open, prevOpen ) => {
        if ( prevOpen && !open ) {
            markTaskPromptSeen( studyPhase.value );
        }
    } );

    watch( studyPhase, nextPhase => {
        if ( abTestInProgress.value && !hasSeenTaskPromptForPhase( nextPhase ) ) {
            taskPromptOpen.value = true;
        }
    } );

    const init = async () => {
        try {
            if ( stateStore.subjects.length === 0 ) {
                await stateStore.fetchSubjects();
            }

            if ( stateStore.subjectsError || stateStore.subjects.length === 0 ) {
                return;
            }
        } finally {
            isLoadingSubjects.value = false;
        }

        if ( abTestInProgress.value ) {
            stateStore.selectedSubject = stateStore.subjects[0].id;
        }
    };

    init();
</script>

<template>
    <div>
        <AbTestQuestionnaireDialog />
        <div
            v-if="abTestInProgress && isLoadingSubjects"
            class="d-flex align-center justify-center fill-height"
        >
            <v-progress-circular indeterminate />
        </div>

        <v-alert
            v-else-if="abTestInProgress && stateStore.subjectsError"
            type="error"
            variant="tonal"
        >
            {{ stateStore.subjectsError }}
        </v-alert>

        <component
            :is="activePage"
            v-else
            :subject-selector-disabled="abTestInProgress"
            :subjects-preloaded="abTestInProgress"
        />

        <StudyTaskPromptDialog
            v-if="abTestInProgress"
            v-model="taskPromptOpen"
        />
        <v-fab
            v-if="abTestInProgress && !taskPromptOpen"
            app
            aria-label="Reopen study task description"
            color="primary"
            icon="mdi-information-outline"
            location="bottom end"
            @click="taskPromptOpen = true"
        />
    </div>
</template>
