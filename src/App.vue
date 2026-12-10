<template>
    <v-app>
        <FinalQuestionnaireDialog v-if="AB_TEST_ENABLED && authStore.isAbTestParticipant && !abTestInProgress" />
        <v-main>
            <router-view />
        </v-main>
        <AssetManager />
        <EthicsConsentDialog v-if="AB_TEST_ENABLED && authStore.isAbTestParticipant" />
    </v-app>
</template>

<script lang="ts" setup>
    import {
        AB_TEST_ENABLED,
        abTestInProgress
    } from './ts/abtest';
    import {
        onMounted,
        watch
    } from 'vue';
    import AssetManager from '@/components/assets/AssetManager.vue';
    import EthicsConsentDialog from '@/components/authz/EthicsConsentDialog.vue';
    import FinalQuestionnaireDialog from './components/techtree/FinalQuestionnaireDialog.vue';
    import {
        loadUserProfile
    } from '@/ts/util/user';
    import {
        useAuthStore
    } from '@/stores/authstore';
    import {
        useTheme
    } from 'vuetify';

    const THEME_STORAGE_KEY = 'sp-theme';
    const authStore = useAuthStore();
    const theme = useTheme();

    onMounted( () => {
        if ( AB_TEST_ENABLED && authStore.isAuth && authStore.ethicsAgreed === null ) {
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
