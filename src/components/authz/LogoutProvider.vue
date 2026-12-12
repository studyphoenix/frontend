<script setup lang="ts">
    import * as sdk from '@janishutz/oidc-login-sdk-browser';
    import {
        clearABTest
    } from '@/ts/abtest';
    import {
        ref
    } from 'vue';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const dialog = ref( false );
    const props = defineProps<{
        'useListItem'?: boolean
    }>();

    const logout = () => {
        const store = useAuthStore();

        store.isAuth = false;
        store.username = '';
        store.email = '';
        store.ethicsAgreed = null;
        store.group = null;
        store.ordering = null;

        clearABTest();

        sdk.auth.logout();
        dialog.value = false;
    };
</script>

<template>
    <v-list-item
        v-if="props.useListItem"
        prepend-icon="mdi-logout"
        title="Logout"
        @click="dialog = true"
    />
    <v-btn
        v-else
        @click="dialog = true"
    >
        Log Out
    </v-btn>
    <v-dialog
        v-model="dialog"
        width="auto"
    >
        <v-card
            max-width="400"
            prepend-icon="mdi-logout"
            text="You are about to be logged out"
            title="Logout"
        >
            <template #actions>
                <v-btn
                    color="medium-emphasis"
                    text="Cancel"
                    variant="text"
                    @click="dialog = false"
                />
                <v-btn
                    class="font-weight-bold"
                    color="primary"
                    text="Log Out"
                    variant="tonal"
                    @click="logout"
                />
            </template>
        </v-card>
    </v-dialog>
</template>
