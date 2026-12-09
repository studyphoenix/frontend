<script setup lang="ts">
    import {
        AB_TEST_SUBJECT_1_NAME,
        AB_TEST_SUBJECT_2_NAME,
        AB_TEST_TARGET_SUBTOPIC_1_NAME,
        AB_TEST_TARGET_SUBTOPIC_2_NAME,
        studyPhase
    } from '@/ts/abtest';
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';

    const isOpen = defineModel<boolean>( {
        'default': false
    } );
    const showTarget = ref( false );
    const targetSubtopic = computed( () => {
        return studyPhase.value === 0 ? AB_TEST_TARGET_SUBTOPIC_1_NAME : AB_TEST_TARGET_SUBTOPIC_2_NAME;
    } );
    const selectedSubject = computed( () => {
        return studyPhase.value === 0 ? AB_TEST_SUBJECT_1_NAME : AB_TEST_SUBJECT_2_NAME;
    } );

    watch( isOpen, async open => {
        if ( open ) {
            showTarget.value = false;
        }
    } );

    const advance = () => {
        if ( showTarget.value ) {
            isOpen.value = false;

            return;
        }

        showTarget.value = true;
    };
</script>

<template>
    <PopupElement
        v-model="isOpen"
        :max-width="640"
    >
        <h2 class="text-h6 font-weight-bold mb-4">
            <template v-if="showTarget">
                Your task
            </template>
            <template v-else>
                Study task
            </template>
        </h2>

        <template v-if="showTarget">
            <p class="text-body-1 mb-6">
                Your task is to open a chat in Professor mode for the next subtopic you should (ideally) study
                before you can effectively study subtopic {{ targetSubtopic }}.

                There may be multiple correct solutions.
            </p>
        </template>
        <template v-else>
            <div class="text-body-1">
                <p class="mb-3">
                    You are studying for your course in {{ selectedSubject }} and,
                    although some topics you have already studied and know well,
                    next week you have a test on {{ targetSubtopic }},
                    for which you have not studied yet.
                </p>
                <p class="mb-3">
                    Although you want to get started with {{ targetSubtopic }} right away,
                    you know that it builds on other subtopics which you have not completed yet.
                    If you jump into this new topic randomly, you might have a hard time understanding anything!
                </p>
                <p class="mb-0">
                    Since you have plenty of time until next week,
                    you decide to study the prerequisites for {{ targetSubtopic }} first.
                </p>
            </div>
        </template>

        <div class="d-flex justify-end ga-2 mt-6">
            <v-btn
                v-if="showTarget"
                color="medium-emphasis"
                variant="text"
                @click="showTarget = false"
            >
                Back
            </v-btn>
            <v-btn
                color="primary"
                @click="advance"
            >
                {{ showTarget ? 'Start task' : 'Next' }}
            </v-btn>
        </div>
    </PopupElement>
</template>
