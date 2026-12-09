/**
 * plugins/vuetify.ts
 *
 * Framework documentation: https://vuetifyjs.com`
 */

import '@mdi/font/css/materialdesignicons.css';
import 'vuetify/styles';
import {
    createVuetify
} from 'vuetify';
import {
    md3
} from 'vuetify/blueprints';

// https://vuetifyjs.com/en/introduction/why-vuetify/#feature-guides
export default createVuetify( {
    'defaults': {
        'VBtn': {
            'color': 'primary',
            'rounded': 'true'
        }
    },
    'blueprint': md3,
    'theme': {
        'defaultTheme': 'system',
        'themes': {
            'light': {
                'colors': {
                    'primary': '#C62828',
                    'on-primary': '#FFFFFF'
                }
            },
            'dark': {
                'colors': {
                    'primary': '#E53935',
                    'on-primary': '#FFFFFF'
                }
            }
        }
    }
} );
