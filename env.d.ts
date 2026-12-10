/// <reference types="vite/client" />
/// <reference types="vite-plugin-vue-layouts-next/client" />

interface ImportMetaEnv {
    readonly VITE_TLX_SURVEY_URL?: string;
    readonly VITE_FINAL_SURVEY_URL?: string;
    readonly VITE_ENABLE_AB_TEST?: string;
    readonly VITE_BACKENDLESS?: string;
}
