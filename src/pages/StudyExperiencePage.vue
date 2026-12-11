<!-- wrapper component that displays EITHER the list OR the tech tree -->
<script setup lang="ts">
    import {
        abTestInProgress,
        showIncorrectSubjectPopup,
        showTechTree
    } from '@/ts/abtest';
    import {
        computed,
        ref
    } from 'vue';
    import AbTestIncorrectDialog from '@/components/techtree/AbTestIncorrectDialog.vue';
    import AbTestQuestionnaireDialog from '@/components/techtree/AbTestQuestionnaireDialog.vue';
    import NaiveListPage from '@/pages/NaiveListPage.vue';
    import StudyTaskPromptDialog from '@/components/techtree/StudyTaskPromptDialog.vue';
    import TechTreePage from '@/pages/TechTreePage.vue';
    import {
        useStateStore
    } from '@/stores/statestore';


    const stateStore = useStateStore();
    const isLoadingSubjects = ref( true );
    const userInitiatedTaskPromptOpen = ref( false );
    const activePage = computed( () => {
        return !showTechTree.value && abTestInProgress.value ? NaiveListPage : TechTreePage;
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

    const dismissIncorrectDialog = ( showTask: boolean ) => {
        userInitiatedTaskPromptOpen.value = showTask;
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
            :subjects-preloaded="abTestInProgress"
        />

        <StudyTaskPromptDialog v-if="abTestInProgress" v-model="userInitiatedTaskPromptOpen" />
        <AbTestQuestionnaireDialog v-if="abTestInProgress" />
        <AbTestIncorrectDialog v-if="abTestInProgress" v-model="showIncorrectSubjectPopup" @continue="dismissIncorrectDialog" />
        <v-fab
            v-if="abTestInProgress"
            app
            aria-label="Reopen study task description"
            color="primary"
            icon="mdi-information-outline"
            location="bottom end"
            @click="userInitiatedTaskPromptOpen = true"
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
