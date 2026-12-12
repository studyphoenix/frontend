<script setup lang="ts">
    import {
        computed,
        ref
    } from 'vue';
    import {
        currentAbStage,
        currentAbVariant,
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

    const isOpen = computed( {
        'get': () => currentAbStage.value === 'questionnaire1' || currentAbStage.value === 'questionnaire2',
        'set': () => { /* Persistent consent dialog cannot be dismissed without accepting. */ }
    } );
    const completionCode = ref( '' );
    const expectedCompletionCode = import.meta.env.VITE_TLX_SURVEY_COMPLETION_CODE?.trim() ?? '';
    const store = useAuthStore();
    const survey = computed( () => buildStudySurveyLink(
        import.meta.env.VITE_TLX_SURVEY_URL,
        {
            'userid': String( store.userid ),
            'ordering': store.ordering
        }
    ) );
    const canContinue = computed( () => Boolean(
        !expectedCompletionCode || ( survey.value.url && completionCode.value.trim() === expectedCompletionCode )
    ) );
    const surveyId = computed( () => `${ currentAbStage.value }:${ currentAbVariant.value }` );

    const handleOpenSurvey = () => {
        logger.logSurveyStart( surveyId.value );
    };

    const continueAfterSurvey = () => {
        if ( canContinue.value ) {
            logger.logSurveyCompletion( surveyId.value );
            completionCode.value = '';
            goToNextStage();
        }
    };
</script>

<template>
    <PopupElement
        v-model="isOpen"
        :max-width="640"
    >
        <h2 class="text-h6 font-weight-bold mb-4">
            Correct Answer!
        </h2>
        <p class="text-body-1 mb-4">
            Please complete a short questionnaire about the interface you just used.
            Afterward, you will repeat the task using the alternative layout.
        </p>

        <v-alert
            v-if="survey.error"
            class="mb-4"
            type="error"
            variant="tonal"
        >
            {{ survey.error }}
        </v-alert>

        <v-alert
            v-if="!expectedCompletionCode"
            class="mb-4"
            type="warning"
            variant="tonal"
        >
            The survey completion code has not been configured.
        </v-alert>

        <v-text-field
            v-if="expectedCompletionCode"
            v-model="completionCode"
            class="mb-2"
            :disabled="!survey.url"
            label="Survey completion code"
            placeholder="Enter the code shown at the end of the questionnaire"
            autocomplete="off"
        />

        <div class="d-flex justify-end ga-2">
            <v-btn
                v-if="survey.url"
                :href="survey.url"
                rel="noopener noreferrer"
                target="_blank"
                variant="outlined"
                @click="handleOpenSurvey"
            >
                Open questionnaire
            </v-btn>
            <v-btn
                color="primary"
                :disabled="!canContinue"
                @click="continueAfterSurvey"
            >
                Continue
            </v-btn>
        </div>
    </PopupElement>
</template>
