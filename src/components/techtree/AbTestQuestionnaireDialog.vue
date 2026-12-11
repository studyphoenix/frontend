<script setup lang="ts">
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';
    import {
        buildStudySurveyLink
    } from '@/ts/util/study-survey';
    import {
        computed
    } from 'vue';
    import {
        currentAbStage
    } from '@/ts/abtest';

    const isOpen = computed( {
        'get': () => currentAbStage.value === 'questionnaire1' || currentAbStage.value === 'questionnaire2',
        'set': () => { /* Persistent consent dialog cannot be dismissed without accepting. */ }
    } );
    const props = defineProps<{
        'userId'?: string;
        'ordering'?: number;
    }>();
    const emit = defineEmits<{
        ( e: 'continue' ): void;
    }>();
    const survey = computed( () => buildStudySurveyLink(
        import.meta.env.VITE_TLX_SURVEY_URL,
        {
            'userid': props.userId ?? null,
            'ordering': props.ordering ?? null
        }
    ) );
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

        <div class="d-flex justify-end ga-2">
            <v-btn
                v-if="survey.url"
                :href="survey.url"
                rel="noopener noreferrer"
                target="_blank"
                variant="outlined"
            >
                Open questionnaire
            </v-btn>
            <v-btn
                color="primary"
                :disabled="!survey.url"
                @click="emit( 'continue' )"
            >
                Continue
            </v-btn>
        </div>
    </PopupElement>
</template>
