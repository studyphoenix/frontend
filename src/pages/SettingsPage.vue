<script setup lang="ts">
    import LogoutProvider from '@/components/authz/LogoutProvider.vue';
    import SideBar from '@/components/SideBar.vue';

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
                Settings
            </h1>
            <LogoutProvider />
        </div>
    </v-container>
</template>

