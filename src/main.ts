import 'unfonts.css';
import * as Sentry from '@sentry/vue';
import App from './App.vue';
import {
    configure
} from '@janishutz/oidc-login-sdk-browser';
import {
    createApp
} from 'vue';
import {
    registerPlugins
} from '@/plugins';

// Detect backend URL
let backendURL: string;

if ( import.meta.env.PROD ) {
    backendURL = import.meta.env.VITE_BACKEND_URL ?? ( location.protocol + '//api.' + location.host );
} else {
    console.warn( '[BACKEND] Development backend enabled' );
    backendURL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:8080';
}

configure( {
    'backendURL': new URL( backendURL ),
    'defaultAuthErrorResolution': 'resolve',
    'authErrorEvent': 'autherror',
    'throwOnNotOkResponse': false
} );

// FIX: run this after the user has accepted the ethics agreement instead of here
// logger.initTracking();

const app = createApp( App );

registerPlugins( app );

app.mount( '#app' );

// Sentry
declare const __APP_VERSION__: string;

if ( import.meta.env.VITE_SENTRY_DSN ) {
    console.log( '[Sentry] Initializing' );
    Sentry.init( {
        'dsn': import.meta.env.VITE_SENTRY_DSN,
        'app': app,

        'release': __APP_VERSION__,

        'integrations': [],
        'tracesSampleRate': 0
    } );
}
