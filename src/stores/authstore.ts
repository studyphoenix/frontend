import {
    defineStore
} from 'pinia';
import {
    ref
} from 'vue';

export const useAuthStore = defineStore( 'authstore', () => {
    const isAuth = ref( import.meta.env.PROD ? false : ( import.meta.env.VITE_BACKENDLESS == 'true' ? true : false ) );
    const username = ref( '' );
    const email = ref( '' );
    const ethicsAgreed = ref<boolean | null>( null );
    const group = ref<number | null>( null );
    const ordering = ref<number | null>( null );

    return {
        isAuth,
        username,
        email,
        ethicsAgreed,
        group,
        ordering
    };
} );
