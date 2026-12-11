<script setup lang="ts">
    import {
        assetManagerMode,
        openAssetManager,
        showAssetManager
    } from '@/composables/asset-manager';
    import LogoutProvider from '@/components/authz/LogoutProvider.vue';
    import {
        abTestInProgress
    } from '@/ts/abtest';
    import {
        computed
    } from 'vue';
    import {
        useAuthStore
    } from '@/stores/authstore';
    import {
        useTheme
    } from 'vuetify';

    const theme = useTheme();
    const toggleTheme = theme.toggle;
    const store = useAuthStore();
    const isAssetManagerOpen = computed( () => showAssetManager.value && assetManagerMode.value === 'default' );
    const displayName = computed( () => store.username.trim() || 'Account' );
    const displayEmail = computed( () => store.email.trim() );
    const userInitials = computed( () => {
        const name = store.username.trim();

        if ( !name ) {
            return '';
        }

        return name
            .split( /\s+/ )
            .slice( 0, 2 )
            .map( part => part[ 0 ]?.toUpperCase() ?? '' )
            .join( '' );
    } );
</script>

<template>
    <v-navigation-drawer
        expand-on-hover
        permanent
        rail
    >
        <v-list nav>
            <v-list-item
                class="profile-item"
                :subtitle="displayEmail || undefined"
                :title="displayName"
            >
                <template #prepend>
                    <v-avatar
                        class="profile-avatar"
                        color="primary"
                        size="28"
                        variant="tonal"
                    >
                        <span v-if="userInitials" class="text-caption font-weight-bold">
                            {{ userInitials }}
                        </span>
                        <v-icon
                            v-else
                            icon="mdi-account-outline"
                            size="18"
                        />
                    </v-avatar>
                </template>
            </v-list-item>
        </v-list>

        <v-divider />

        <v-list density="compact" nav>
            <v-list-item
                :active="isAssetManagerOpen ? false : undefined"
                :disabled="abTestInProgress"
                prepend-icon="mdi-home"
                title="Home"
                value="home"
                link
                to="/app"
            />
            <v-list-item
                :active="isAssetManagerOpen ? false : undefined"
                prepend-icon="mdi-sitemap"
                title="Tech Tree"
                value="techtree"
                link
                to="/techtree"
            />
            <v-list-item
                :active="isAssetManagerOpen"
                prepend-icon="mdi-folder-multiple-outline"
                title="Assets"
                :disabled="abTestInProgress"
                @click="openAssetManager( 'default' )"
            />
        </v-list>
        <template #append>
            <v-list density="compact">
                <logout-provider :use-list-item="true" />
                <v-list-item
                    prepend-icon="mdi-theme-light-dark"
                    title="Theme"
                    @click="toggleTheme()"
                />
            </v-list>
        </template>
    </v-navigation-drawer>
</template>

<style scoped lang="scss">
    .profile-item {
        cursor: default;
    }

    .profile-avatar {
        user-select: none;
    }
</style>
