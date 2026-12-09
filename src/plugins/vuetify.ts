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

const THEME_STORAGE_KEY = 'sp-theme';

const getSavedTheme = (): 'light' | 'dark' | 'system' => {
    try {
        const saved = localStorage.getItem( THEME_STORAGE_KEY );

        return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
        return 'system';
    }
};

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
        'defaultTheme': getSavedTheme(),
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
