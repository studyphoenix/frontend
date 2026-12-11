<script setup lang="ts">
    import {
        AB_TEST_SUBJECT_1_NAME,
        AB_TEST_SUBJECT_2_NAME,
        AB_TEST_TARGET_SUBTOPIC_1_NAME,
        AB_TEST_TARGET_SUBTOPIC_2_NAME,
        currentAbStage,
        studyPhase
    } from '@/ts/abtest';
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';

    // TODO: Select the correct subject
    const isOpen = computed( {
        'get': () => currentAbStage.value === 'instructions1' || currentAbStage.value === 'instructions2',
        'set': () => { /* Persistent consent dialog cannot be dismissed without accepting. */ }
    } );
    const showTarget = ref( false );
    const targetSubtopic = computed( () => {
        const raw = studyPhase.value === 0 ? AB_TEST_TARGET_SUBTOPIC_1_NAME : AB_TEST_TARGET_SUBTOPIC_2_NAME;

        return raw.trim() || 'the target subtopic';
    } );
    const selectedSubject = computed( () => {
        const raw = studyPhase.value === 0 ? AB_TEST_SUBJECT_1_NAME : AB_TEST_SUBJECT_2_NAME;

        return raw.trim();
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
            <div class="text-body-1 mb-6">
                <p class="mb-3">
                    Find the next prerequisite subtopic you should study before {{ targetSubtopic }}
                    and open a chat in Professor mode for it.
                </p>
                <p class="mb-0">
                    If more than one prerequisite qualifies, any of them is a valid choice.
                </p>
            </div>
        </template>
        <template v-else>
            <div class="text-body-1">
                <p class="mb-3">
                    <template v-if="selectedSubject">
                        You are studying for your {{ selectedSubject }} course and have a test next week on
                        {{ targetSubtopic }}, which you have not studied yet.
                    </template>
                    <template v-else>
                        You have a test next week on {{ targetSubtopic }}, which you have not studied yet.
                    </template>
                </p>
                <p class="mb-3">
                    Although you want to jump into {{ targetSubtopic }} right away, it builds on prerequisite
                    subtopics that you have not completed yet, so starting there directly would be hard to follow.
                </p>
                <p class="mb-0">
                    Since you still have time before the test, you decide to study the missing prerequisites for
                    {{ targetSubtopic }} first.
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
