import {
    createRouter,
    createWebHistory
} from 'vue-router';
import {
    abTestInProgress
} from '@/ts/abtest';
import {
    auth
} from '@janishutz/oidc-login-sdk-browser';
import {
    loadUserProfile
} from '@/ts/util/user';
import logger from '@/ts/logger';
import {
    useAuthStore
} from '@/stores/authstore';

const router = createRouter( {
    'history': createWebHistory( import.meta.env.BASE_URL ),
    'routes': [
        {
            'path': '/',
            'name': 'home',
            'component': () => import( '@/pages/StartPage.vue' ),
            'meta': {
                'title': 'Home',
                'auth': false
            }
        },
        {
            'path': '/test',
            'name': 'test',
            'component': () => import( '@/pages/TestPage.vue' ),
            'meta': {
                'title': 'Test',
                'auth': false
            }
        },
        {
            'path': '/app',
            'name': 'app',
            'component': () => import( '@/pages/AppPage.vue' ),
            'meta': {
                'title': 'App',
                'auth': true
            }
        },
        {
            'path': '/techtree',
            'name': 'techtree',
            'component': () => import( '@/pages/StudyExperiencePage.vue' ),
            'meta': {
                'title': 'Tech Tree',
                'auth': true,
                'allowedForAbTest': true
            }
        },
        {
            'path': '/chat/:id?',
            'name': 'chat',
            'component': () => import( '@/pages/ChatPage.vue' ),
            'meta': {
                'title': 'Chat',
                'auth': true
            }
        },
        {
            'path': '/subjects',
            'name': 'subject-picker',
            'redirect': {
                'name': 'app'
            }
        },
        {
            'path': '/test-chat',
            'name': 'test-chat',
            'component': () => import( '@/pages/TestChatPage.vue' ),
            'meta': {
                'title': 'Test Chat View',
                'auth': true
            }
        }
    ]
} );

router.beforeEach( async to => {
    const store = useAuthStore();

    if ( abTestInProgress.value && !to.meta.allowedForAbTest ) {
        return {
            'name': 'techtree'
        };
    } else if ( to.meta.auth && !store.isAuth ) {
        try {
            store.isAuth = await auth.check();
        } catch {
            store.isAuth = false;
        }

        if ( !store.isAuth ) {
            return {
                'name': 'home'
            };
        } else {
            await loadUserProfile();
        }
    } else if ( to.name === 'home' && store.isAuth ) {
        return {
            'name': 'app'
        };
    }
} );

router.afterEach( to => {
    window.scrollTo( {
        'top': 0,
        'behavior': 'smooth'
    } );
    document.title = to.meta.title ? to.meta.title + ' - StudyPhoenix' : 'StudyPhoenix';
    logger.logPageView( String( to.name ?? 'unknown page' ), to.fullPath );
    // NProgress.done();
} );

export default router;
