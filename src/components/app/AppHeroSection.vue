<script setup lang="ts">
    import type {
        ModelSubject
    } from '@/ts/types/api';
    import {
        computed
    } from 'vue';
    import {
        openAssetManager
    } from '@/composables/asset-manager';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const props = defineProps<{
        'lastOpenedSubject': ModelSubject | null;
        'hasSubjects': boolean;
    }>();
    const emit = defineEmits<{
        'open-subject': [ subject: ModelSubject ];
    }>();
    const authStore = useAuthStore();
    const greetingText = computed( () => {
        const name = authStore.username.trim();

        return name ? `Welcome back, ${ name }` : 'Welcome back';
    } );
    const heroSubtitle = computed( () => {
        if ( props.lastOpenedSubject ) {
            return `Pick up where you left off in ${ props.lastOpenedSubject.name } or choose another subject below.`;
        }

        if ( props.hasSubjects ) {
            return 'Choose a subject below to continue studying or manage your materials.';
        }

        return 'Create your first subject or upload lecture materials to get started.';
    } );
</script>

<template>
    <header class="app-hero">
        <div class="app-hero__identity">
            <img
                alt="StudyPhoenix logo"
                class="app-hero__logo"
                height="64"
                src="/web-app-manifest-512x512.png"
                width="64"
            >

            <div>
                <h1 class="app-hero__title">
                    {{ greetingText }}
                </h1>
                <p class="app-hero__subtitle">
                    {{ heroSubtitle }}
                </p>
            </div>
        </div>

        <div class="app-hero__actions">
            <v-btn
                v-if="props.lastOpenedSubject"
                append-icon="mdi-arrow-right"
                color="primary"
                size="large"
                @click="emit( 'open-subject', props.lastOpenedSubject )"
            >
                Continue studying
            </v-btn>

            <v-btn
                color="on-surface"
                prepend-icon="mdi-folder-multiple-outline"
                size="large"
                variant="outlined"
                @click="openAssetManager( 'default' )"
            >
                Asset Manager
            </v-btn>
        </div>
    </header>
</template>
