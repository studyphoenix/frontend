<script setup lang="ts">
    import {
        ref,
        watch
    } from 'vue';
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';

    const isOpen = defineModel<boolean>( {
        'default': false
    } );
    const showTarget = ref( false );

    watch( isOpen, open => {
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
                Your target subtopic is <strong>[Subtopic title]</strong>. Find the next subtopic you should study first,
                then open a chat in Professor mode for it.
            </p>
        </template>
        <template v-else>
            <div class="text-body-1">
                <p class="mb-3">
                    Assume you are studying subject S and have already studied some of its subtopics. Let X be a subtopic of S
                    that you have not studied yet.
                </p>
                <p class="mb-3">
                    Some subtopics build on each other. To study a subtopic a2 effectively, you should probably study a1 first.
                </p>
                <p class="mb-0">
                    Your task is to open a chat in Professor mode for the next subtopic you should study before you can
                    effectively study subtopic X.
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
