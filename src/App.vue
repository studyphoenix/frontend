<template>
    <v-app>
        <v-main>
            <router-view />
        </v-main>
        <AssetManager />
        <EthicsConsentDialog v-if="abTestEnabled" />
    </v-app>
</template>

<script lang="ts" setup>
    import {
        isAbTestEnabled,
        loadUserProfile
    } from '@/ts/util/user';
    import {
        onMounted,
        watch
    } from 'vue';
    import AssetManager from '@/components/assets/AssetManager.vue';
    import EthicsConsentDialog from '@/components/authz/EthicsConsentDialog.vue';
    import {
        useAuthStore
    } from '@/stores/authstore';
    import {
        useTheme
    } from 'vuetify';

    const THEME_STORAGE_KEY = 'sp-theme';
    const abTestEnabled = isAbTestEnabled();
    const authStore = useAuthStore();
    const theme = useTheme();

    onMounted( () => {
        if ( abTestEnabled && authStore.isAuth && authStore.ethicsAgreed === null ) {
            void loadUserProfile();
        }
    } );

    watch( () => theme.global.name.value, name => {
        if ( theme.isSystem.value ) {
            return;
        }

        if ( name === 'light' || name === 'dark' ) {
            try {
                localStorage.setItem( THEME_STORAGE_KEY, name );
            } catch { /* */ }
        }
    } );
</script>
