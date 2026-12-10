import {
    activeFormat,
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

export const isAbTestEnabled = (): boolean => import.meta.env.VITE_ENABLE_AB_TEST === 'true';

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
        loadPhase();
    } catch { /* emtpy */ }
        store.group = user.group ?? null;
        store.ordering = user.ordering ?? null;
        store.ethicsAgreed = Boolean( user.ethicsAgreed );

        if ( isAbTestEnabled() && store.ethicsAgreed ) {
            logger.initTracking();
        }
    } catch { /* empty */ }
};

export const agreeToEthics = async (): Promise<void> => {
    const store = useAuthStore();
    const res = await request.post( '/user/ethics-agree', '' );

    if ( !res.ok ) {
        throw new Error( `Failed to record ethics consent (${ res.status }).` );
    }

    store.ethicsAgreed = true;

    if ( isAbTestEnabled() ) {
        logger.initTracking();
    }
};
