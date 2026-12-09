<script setup lang="ts">
    import * as sdk from '@janishutz/oidc-login-sdk-browser';
    import {
        onMounted,
        ref
    } from 'vue';
    import {
        loadUserProfile
    } from '@/ts/util/user';
    import router from '@/router';
    import {
        useAuthStore
    } from '@/stores/authstore';

    const props = withDefaults( defineProps<{
        'autoCheck'?: boolean;
        'label'?: string;
        'color'?: string;
        'variant'?: 'flat' | 'text' | 'elevated' | 'tonal' | 'outlined' | 'plain';
        'size'?: 'x-small' | 'small' | 'default' | 'large' | 'x-large';
        'appendIcon'?: string;
        'prependIcon'?: string;
    }>(), {
        'autoCheck': true,
        'label': 'Log In',
        'color': 'primary',
        'variant': 'elevated',
        'size': 'default',
        'appendIcon': undefined,
        'prependIcon': undefined
    } );
    const store = useAuthStore();
    const isLoggingIn = ref( props.autoCheck );

    const check = async ( force?: boolean ) => {
        isLoggingIn.value = true;

        try {
            store.isAuth = await sdk.auth.check( force ? 'force=true' : undefined );

            if ( store.isAuth ) {
                await loadUserProfile();
                await router.push( '/app' );
            }
        } catch ( e ) {
            if ( e instanceof sdk.request.AuthError ) {
                throw e;
            }
        }

        isLoggingIn.value = false;
    };

    const login = () => {
        if ( isLoggingIn.value ) return;

        isLoggingIn.value = true;
        sdk.auth.login();
        isLoggingIn.value = false;
    };

    if ( props.autoCheck ) {
        onMounted( check );
    }
</script>

<template>
    <v-btn
        :append-icon="props.appendIcon"
        :color="props.color"
        :loading="isLoggingIn"
        :prepend-icon="props.prependIcon"
        :size="props.size"
        :variant="props.variant"
        @click="login"
    >
        {{ props.label }}
    </v-btn>
</template>
