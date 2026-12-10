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
            'color': 'primary'
        }
    },
    'blueprint': md3,
    'theme': {
        'defaultTheme': getSavedTheme(),
        'themes': {
            'light': {
                'colors': {
                    'background': '#FAFAFA',
                    'surface': '#FFFFFF',
                    'surface-bright': '#FFFFFF',
                    'surface-light': '#F4F4F5',
                    'surface-variant': '#71717A',
                    'on-surface-variant': '#FFFFFF',
                    'on-background': '#18181B',
                    'on-surface': '#18181B',
                    'primary': '#C62828',
                    'on-primary': '#FFFFFF',
                    'secondary': '#475569',
                    'on-secondary': '#FFFFFF',
                    'error': '#B91C1C',
                    'on-error': '#FFFFFF',
                    'success': '#2E7D32',
                    'on-success': '#FFFFFF',
                    'warning': '#D97706',
                    'on-warning': '#FFFFFF',
                    'info': '#0284C7',
                    'on-info': '#FFFFFF'
                }
            },
            'dark': {
                'colors': {
                    'background': '#111113',
                    'surface': '#1A1A1E',
                    'surface-bright': '#27272A',
                    'surface-light': '#27272A',
                    'surface-variant': '#71717A',
                    'on-surface-variant': '#FFFFFF',
                    'on-background': '#F4F4F5',
                    'on-surface': '#F4F4F5',
                    'primary': '#E53935',
                    'on-primary': '#FFFFFF',
                    'secondary': '#94A3B8',
                    'on-secondary': '#0F172A',
                    'error': '#EF5350',
                    'on-error': '#FFFFFF',
                    'success': '#4CAF50',
                    'on-success': '#FFFFFF',
                    'warning': '#FB8C00',
                    'on-warning': '#18181B',
                    'info': '#38BDF8',
                    'on-info': '#0F172A'
                }
            }
        }
    }
} );
