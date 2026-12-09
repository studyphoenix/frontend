<!-- wrapper component that displays EITHER the list OR the tech tree -->
<script setup lang="ts">
    import {
        abTestInProgress,
        activeFormat
    } from '@/ts/abtest';
    import {
        computed,
        ref
    } from 'vue';
    import NaiveListPage from '@/pages/NaiveListPage.vue';
    import StudyTaskPromptDialog from '@/components/techtree/StudyTaskPromptDialog.vue';
    import TechTreePage from '@/pages/TechTreePage.vue';
    import {
        useStateStore
    } from '@/stores/statestore';


    const stateStore = useStateStore();
    // FIXME: this doesn't make much sense. They should be loaded at all times.
    const isLoadingSubjects = ref( abTestInProgress.value );
    const taskPromptOpen = ref( abTestInProgress.value );
    const activePage = computed( () => {
        return activeFormat.value === 'naive-list' && abTestInProgress.value ? NaiveListPage : TechTreePage;
    } );

    const initializeStudy = async () => {
        if ( !abTestInProgress.value ) {
            return;
        }

        try {
            await stateStore.fetchSubjects();

            if ( stateStore.subjectsError || stateStore.subjects.length === 0 ) {
                return;
            }

            const firstSubject = stateStore.subjects[0];

            stateStore.selectedSubject = firstSubject.id;
        } finally {
            isLoadingSubjects.value = false;
        }
    };

    initializeStudy();
</script>

<template>
    <div>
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
    </div>
</template>
