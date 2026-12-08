<script setup lang="ts">
    const isOpen = defineModel<boolean>( {
        'default': false
    } );
</script>

<template>
    <v-dialog
        v-model="isOpen"
        max-width="640"
        persistent
    >
        <v-card class="pa-5">
            <v-card-title class="text-h6 font-weight-bold px-0 pt-0">
                Study task
            </v-card-title>

            <v-card-text class="px-0 pb-2">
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
            </v-card-text>

            <v-card-actions class="justify-end px-0 pb-0">
                <v-btn
                    color="primary"
                    @click="isOpen = false"
                >
                    Start task
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>
