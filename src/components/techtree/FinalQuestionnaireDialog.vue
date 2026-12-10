<script setup lang="ts">
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';
    import {
        buildStudySurveyLink
    } from '@/ts/util/study-survey';
    import {
        computed
    } from 'vue';

    const isOpen = defineModel<boolean>( {
        'default': false
    } );
    const props = defineProps<{
        'userId'?: string;
        'group'?: number;
    }>();
    const survey = computed( () => buildStudySurveyLink(
        import.meta.env.VITE_FINAL_SURVEY_URL,
        {
            'userid': props.userId ?? null,
            'group': props.group ?? null
        }
    ) );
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
        <p class="text-body-1 mb-4">
            Thanks for completing our A/B test.
            We would now like you to freely explore the app and to fill out our final questionnaire,
            asking you about your experience using the app.
            <strong>You can close this popup and open it again whenever you like in the bottom right corner.</strong>
        </p>

        <v-alert
            v-if="survey.error"
            class="mb-4"
            type="error"
            variant="tonal"
        >
            {{ survey.error }}
        </v-alert>

        <div class="d-flex justify-end">
            <v-btn
                v-if="survey.url"
                :href="survey.url"
                color="primary"
                rel="noopener noreferrer"
                target="_blank"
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
        @click="isOpen = true"
    />
</template>
