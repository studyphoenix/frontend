<!-- wrapper component that displays EITHER the list OR the tech tree -->
<script setup lang="ts">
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

    type SubtopicFormat = 'tech-tree' | 'naive-list';

    const isAbTestEnabled = import.meta.env.VITE_ENABLE_AB_TEST === 'true';
    const stateStore = useStateStore();
    const isLoadingSubjects = ref( isAbTestEnabled );
    const taskPromptOpen = ref( isAbTestEnabled );
    // Default to the existing view until the profile API exposes the experiment ordering.
    const activeFormat = ref<SubtopicFormat>( 'tech-tree' );
    const activePage = computed( () => {
        return activeFormat.value === 'naive-list' ? NaiveListPage : TechTreePage;
    } );

    const initializeStudy = async () => {
        if ( !isAbTestEnabled ) {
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
            v-if="isAbTestEnabled && isLoadingSubjects"
            class="d-flex align-center justify-center fill-height"
        >
            <v-progress-circular indeterminate />
        </div>

        <v-alert
            v-else-if="isAbTestEnabled && stateStore.subjectsError"
            type="error"
            variant="tonal"
        >
            {{ stateStore.subjectsError }}
        </v-alert>

        <v-alert
            v-else-if="isAbTestEnabled && stateStore.subjects.length === 0"
            type="info"
            variant="tonal"
        >
            Experiment subjects and their tech trees will be provisioned after the participant setup is finalized.
        </v-alert>

        <component
            :is="activePage"
            v-else
            :subject-selector-disabled="isAbTestEnabled"
            :subjects-preloaded="isAbTestEnabled"
        />

        <StudyTaskPromptDialog
            v-if="isAbTestEnabled"
            v-model="taskPromptOpen"
        />
    </div>
</template>
