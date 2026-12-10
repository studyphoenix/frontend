<script setup lang="ts">
    import {
        computed
    } from 'vue';
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';
    import {
        buildStudySurveyLink
    } from '@/ts/util/study-survey';

    const isOpen = defineModel<boolean>( {
        'default': false
    } );
    const props = defineProps<{
        'userId': string | null;
        'group': number | null;
    }>();
    const survey = computed( () => buildStudySurveyLink(
        import.meta.env.VITE_FINAL_SURVEY_URL,
        {
            'userid': props.userId,
            'group': props.group
        }
    ) );
</script>

<template>
    <PopupElement
        v-model="isOpen"
        :max-width="640"
    >
        <h2 class="text-h6 font-weight-bold mb-4">
            Explore the app
        </h2>
        <p class="text-body-1 mb-4">
            Please freely explore the app by closing this popup, and complete the final questionnaire.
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
                Open final questionnaire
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
