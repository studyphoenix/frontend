<script setup lang="ts">
    import PopupElement from '@/components/custom-ui-elements/PopupElement.vue';
    import {
        isWrongChatType
    } from '@/ts/abtest';

    const isOpen = defineModel<boolean>( {
        'required': true
    } );
    const emit = defineEmits<{
        ( e: 'continue', showTask: boolean ): void;
    }>();

    const continueTrying = ( showTask: boolean ) => {
        isOpen.value = false;
        isWrongChatType.value = false;
        emit( 'continue', showTask );
    };
</script>

<template>
    <PopupElement
        v-model="isOpen"
        :show-close="true"
        :max-width="640"
    >
        <h2 class="text-h6 font-weight-bold mb-4">
            Incorrect Answer
        </h2>
        <p v-if="!isWrongChatType" class="text-body-1 mb-4">
            This is not a subtopic you'd study ideally.
            If you wish to see the task again, click below
        </p>
        <p v-else class="text-body-1 mb-4">
            You have found a correct subtopic, yet you first want to study with the materials,
            which the selected chat mode isn't suited to.
        </p>

        <div class="d-flex justify-end ga-2">
            <v-btn
                color="primary"
                @click="() => continueTrying( true )"
            >
                View task
            </v-btn>
            <v-btn
                color="primary"
                @click="() => continueTrying( false )"
            >
                Continue
            </v-btn>
        </div>
    </PopupElement>
</template>
