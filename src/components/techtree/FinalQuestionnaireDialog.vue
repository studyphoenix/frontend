<script setup lang="ts">
    import {
        computed,
        ref
    } from 'vue';
    import {
        currentAbStage,
        goToNextStage
    } from '@/ts/abtest';
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';
    import {
        buildStudySurveyLink
    } from '@/ts/util/study-survey';
    import logger from '@/ts/logger';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const userRequestedShow = ref( false );
    const isOpen = computed( {
        'get': () => currentAbStage.value === 'finish' || userRequestedShow.value,
        'set': () => {
            userRequestedShow.value = false;
            goToNextStage();
        }
    } );
    const baseUrl = import.meta.env.VITE_FINAL_SURVEY_URL;
    const store = useAuthStore();
    const survey = computed( () => buildStudySurveyLink(
        baseUrl,
        {
            'userid': String( store.userid ),
            'ordering': store.ordering
        }
    ) );

    const handleOpenSurvey = () => {
        logger.logSurveyStart( 'final' );
    };
</script>

<template>
    <PopupElement
        v-model="isOpen"
        :show-close="true"
        :max-width="640"
    >
        <h2 class="text-h6 font-weight-bold mb-4">
            Explore the app
        </h2>
        <div class="text-body-1 mb-4">
            <p class="mb-3">
                Thank you for completing the comparison task.
                Before filling out our final questionnaire, please explore the rest of StudyPhoenix (such as the
                study chat modes and flashcards) so you can evaluate your overall experience.
            </p>
            <p class="mb-0 font-weight-medium">
                Close this dialog while you explore, then reopen the questionnaire anytime using the button in the
                bottom right corner.
            </p>
        </div>

        <v-alert
            v-if="survey.error"
            class="mb-4"
            type="error"
            variant="tonal"
        >
            {{ survey.error }}
        </v-alert>

        <div v-if="baseUrl" class="d-flex justify-end">
            <v-btn
                v-if="survey.url"
                :href="survey.url"
                color="primary"
                rel="noopener noreferrer"
                target="_blank"
                @click="handleOpenSurvey"
            >
                Open questionnaire
            </v-btn>
        </div>
    </PopupElement>

    <v-fab
        v-if="!isOpen"
        app
        aria-label="Reopen final questionnaire"
        color="primary"
        icon="mdi-clipboard-text-outline"
        location="bottom end"
        @click="userRequestedShow = true"
    />
</template>
