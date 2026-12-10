import {
    AB_TEST_ENABLED,
    activeFormat,
    abTestInProgress,
    loadPhase
} from '../abtest';
import type {
    ControllerUserProfileResponse
} from '../types/api';
import logger from '@/ts/logger';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';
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
        activeFormat.value = user.ordering === 0 ? 'naive-list' : 'tech-tree';
        store.group = user.group ?? null;
        store.ordering = user.ordering ?? null;
        store.ethicsAgreed = Boolean( user.ethicsAgreed );
        abTestInProgress.value = AB_TEST_ENABLED && store.isAbTestParticipant;

        if ( abTestInProgress.value ) {
            loadPhase();
        }

        if ( abTestInProgress.value && store.ethicsAgreed ) {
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
        logger.initTracking();
    }
};
