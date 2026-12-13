import {
    AB_TEST_ENABLED,
    clearABTest,
    currentAbStage,
    enableABTest,
    loadExistingAbTestProgress,
    startABTest
} from '../abtest';
import type {
    ControllerUserProfileResponse
} from '../types/api';
import logger from '@/ts/logger';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';
import router from '@/router';
import {
    useAuthStore
} from '@/stores/authstore';

export const loadUserProfile = async () => {
    const store = useAuthStore();

    if ( import.meta.env.VITE_BACKENDLESS === 'true' ) {
        store.ethicsAgreed = true;

        return;
    }

    try {
        const res = await request.get( '/user/profile' );

        if ( !res.ok ) {
            return;
        }

        const user = await res.json() as ControllerUserProfileResponse;

        store.username = user.username;
        store.email = user.email;
        store.group = user.group ?? null;
        store.ordering = user.ordering ?? null;
        store.userid = user.userId;
        store.ethicsAgreed = Boolean( user.ethicsAgreed );

        loadExistingAbTestProgress();

        if ( currentAbStage.value === 'inactive' && store.group !== null )
            enableABTest( user.ordering! );

        if ( store.group === null )
            clearABTest();

        if ( AB_TEST_ENABLED && store.isAbTestParticipant && store.ethicsAgreed ) {
            if ( currentAbStage.value === 'waiting' ) {
                if ( router.currentRoute.value.name !== 'techtree' ) {
                    await router.push( {
                        'name': 'techtree'
                    } );
                }

                startABTest();
            }

            logger.initTracking();
        }
    } catch { /* emtpy */ }
};

export const agreeToEthics = async (): Promise<void> => {
    const store = useAuthStore();
    const res = await request.post( '/user/ethics-agree', '' );

    if ( !res.ok ) {
        throw new Error( `Failed to record ethics consent (${ res.status }).` );
    }

    store.ethicsAgreed = true;

    if ( AB_TEST_ENABLED && store.isAbTestParticipant ) {
        startABTest();
        logger.initTracking();
    }
};
