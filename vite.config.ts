import {
    URL,
    fileURLToPath
} from 'node:url';
import Vuetify, {
    transformAssetUrls
} from 'vite-plugin-vuetify';
import {
    defineConfig,
    loadEnv
} from 'vite';
import Fonts from 'unplugin-fonts/vite';
import Vue from '@vitejs/plugin-vue';
import {
    sentryVitePlugin
} from '@sentry/vite-plugin';

// https://vitejs.dev/config/
export default defineConfig( ( {
    mode
} ) => {
    const env = loadEnv( mode, process.cwd(), '' );
    const v = JSON.stringify( process.env.npm_package_version );

    return {
        'plugins': [
            Vue( {
                'template': {
                    transformAssetUrls
                }
            } ),
            // https://github.com/vuetifyjs/vuetify-loader/tree/master/packages/vite-plugin#readme
            Vuetify( {
                'autoImport': true,
                'styles': {
                    'configFile': 'src/styles/settings.scss'
                }
            } ),
            Fonts( {
                'fontsource': {
                    'families': [ {
                        'name': 'Roboto',
                        'weights': [
                            100,
                            300,
                            400,
                            500,
                            700,
                            900
                        ],
                        'styles': [
                            'normal',
                            'italic'
                        ]
                    } ]
                }
            } ),
            sentryVitePlugin( {
                'project': env.SENTRY_PROJ,
                'org': env.SENTRY_ORG,
                'url': env.SENTRY_URL,
                'debug': true,
                'authToken': env.SENTRY_AUTH_TOKEN,
                'release': {
                    'name': v,
                    'create': false,
                    'finalize': false,
                    'inject': true
                },
                // optional: delete sourcemaps after upload so they are not served publicly
                'sourcemaps': {
                    'filesToDeleteAfterUpload': [ './dist/**/*.map' ]
                }
            } )
        ],
        'build': {
            'sourcemap': true
        },
        'define': {
            '__APP_VERSION__': v,
            'process.env': {}
        },
        'resolve': {
            'alias': {
                '@': fileURLToPath( new URL( 'src', import.meta.url ) )
            },
            'extensions': [
                '.js',
                '.json',
                '.jsx',
                '.mjs',
                '.ts',
                '.tsx',
                '.vue'
            ]
        },
        'server': {
            'port': 8081
        }
    };
} );
