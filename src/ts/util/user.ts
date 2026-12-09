import type {
    ControllerUserProfileResponse
} from '../types/api';
import {
    activeFormat
} from '../abtest';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';
import {
    useAuthStore
} from '@/stores/authstore';

export const loadUserProfile = async () => {
    const store = useAuthStore();

    try {
        const user = await ( await request.get( '/user/profile' ) ).json() as ControllerUserProfileResponse;

        store.username = user.username;
        store.email = user.email;
        activeFormat.value = user.ordering === 0 ? 'naive-list' : 'tech-tree';
    } catch { /* emtpy */ }
};
