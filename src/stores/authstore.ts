import {
    computed,
    ref
} from 'vue';
import {
    defineStore
} from 'pinia';

export const useAuthStore = defineStore( 'authstore', () => {
    const isAuth = ref( import.meta.env.PROD ? false : ( import.meta.env.VITE_BACKENDLESS == 'true' ? true : false ) );
    const username = ref( '' );
    const email = ref( '' );
    const userid = ref( -1 );
    const ethicsAgreed = ref<boolean | null>( null );
    const group = ref<number | null>( null );
    const ordering = ref<number | null>( null );
    const isAbTestParticipant = computed( () => group.value !== null );

    return {
        isAuth,
        username,
        email,
        ethicsAgreed,
        group,
        ordering,
        isAbTestParticipant,
        userid
    };
} );
