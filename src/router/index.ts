import {
    createRouter,
    createWebHistory
} from 'vue-router';
import {
    auth
} from '@janishutz/oidc-login-sdk-browser';
import {
    loadUserProfile
} from '@/ts/util/user';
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
            'component': () => import( '@/pages/TechTreePage.vue' ),
            'props': route => ( {
                'subtopic_format': route.query.subtopic_format === 'naive-list' ? 'naive-list' : 'tech-tree',
                'subtopic_title': typeof route.query.subtopic_title === 'string'
                    ? route.query.subtopic_title
                    : '[Subtopic title]'
            } ),
            'meta': {
                'title': 'Tech Tree',
                'auth': true
            }
        },
        {
            'path': '/naive-list',
            'name': 'naive-list',
            'component': () => import( '@/pages/NaiveListPage.vue' ),
            'meta': {
                'title': 'Subtopic List',
                'auth': true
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
            'component': () => import( '@/components/subjects/SubjectPicker.vue' ),
            'meta': {
                'title': 'Subjects',
                'auth': true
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

    if ( to.meta.auth && !store.isAuth ) {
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
            loadUserProfile();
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
    // NProgress.done();
} );

export default router;
