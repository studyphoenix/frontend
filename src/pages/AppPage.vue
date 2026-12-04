<script setup lang="ts">
    import LogoutProvider from '@/components/authz/LogoutProvider.vue';
    import SideBar from '@/components/SideBar.vue';
    import {
        openAssetManager
    } from '@/composables/asset-manager';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const store = useAuthStore();
</script>

<template>
    <v-container class="fill-height d-flex flex-column">
        <SideBar />
        <div class="d-flex flex-column align-center justify-center flex-grow-1 text-center">
                        <h1 class="text-h4 font-weight-bold mb-3">
                Welcome back, {{ store.username ? store.username : 'Unknown User' }}
            </h1>
            <p class="text-body-1 text-medium-emphasis mb-4">
                To get started, choose a subject
            </p>
            <v-btn
                append-icon="mdi-arrow-right"
                color="primary"
                to="/subjects"
            >
                To subjects
            </v-btn>
            <v-btn
                class="mt-4"
                @click="() => openAssetManager( 'default' )"
            >
                Open Asset Manager
            </v-btn>
            <img
                class="mb-5"
                src="/favicon.svg"
                alt="StudyPhoenix logo"
                width="256"
                height="256"
            >
        </div>
        <div class="d-flex justify-end mt-auto">
            <LogoutProvider />
        </div>
    </v-container>
</template>

