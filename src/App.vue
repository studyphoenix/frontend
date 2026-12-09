<template>
    <v-app>
        <v-main>
            <router-view />
        </v-main>
        <AssetManager />
    </v-app>
</template>

<script lang="ts" setup>
    import AssetManager from '@/components/assets/AssetManager.vue';
    import {
        useTheme
    } from 'vuetify';
    import {
        watch
    } from 'vue';

    const THEME_STORAGE_KEY = 'sp-theme';
    const theme = useTheme();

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
