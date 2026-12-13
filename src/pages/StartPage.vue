<script setup lang="ts">
    import '@/styles/landing-page.scss';
    import LandingModesSection from '@/components/landing/LandingModesSection.vue';
    import LoginProvider from '@/components/authz/LoginProvider.vue';
    import {
        computed
    } from 'vue';
    import {
        useTheme
    } from 'vuetify';

    const theme = useTheme();
    const isDark = computed( () => theme.global.current.value.dark );

    const toggleTheme = () => {
        theme.toggle();
    };

    const scrollToHowItWorks = () => {
        document.getElementById( 'how-it-works' )?.scrollIntoView( {
            'behavior': 'smooth'
        } );
    };

    const version = ( import.meta.env.VITE_GIT_REF ? ( import.meta.env.VITE_GIT_REF as string ).slice( 0, 10 ) : 'dev' ) + ( import.meta.env.PROD ? '-prod' : '-dev' );
    const gitRef = import.meta.env.VITE_GIT_REF;
</script>

<template>
    <div class="landing-page">
        <div class="landing-fold">
            <div class="landing-shell landing-fold__content">
                <header class="landing-header">
                    <a class="landing-header__brand" href="/">
                        <span class="landing-header__title">StudyPhoenix</span>
                    </a>

                    <div class="landing-header__actions">
                        <v-btn
                            aria-label="Toggle color theme"
                            color="on-surface"
                            :icon="isDark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
                            size="small"
                            variant="text"
                            @click="toggleTheme"
                        />
                    </div>
                </header>

                <section class="landing-hero">
                    <div class="landing-hero__inner">
                        <img
                            alt="StudyPhoenix logo"
                            class="landing-hero__logo mb-6"
                            height="148"
                            src="/web-app-manifest-512x512.png"
                            width="148"
                        >

                        <h1 class="landing-hero__title mb-4">
                            Know what to study next.
                        </h1>

                        <p class="landing-hero__subtitle mb-7">
                            Upload your lecture slides and notes, see how topics build on each other
                            and practice every subtopic with guided explanations, flashcards
                            or progressive hints.
                        </p>

                        <div class="d-flex flex-wrap justify-center align-center ga-3">
                            <LoginProvider
                                append-icon="mdi-arrow-right"
                                color="primary"
                                label="Log In"
                                size="large"
                            />
                            <v-btn
                                color="primary"
                                size="large"
                                variant="text"
                                @click="scrollToHowItWorks"
                            >
                                How it works
                            </v-btn>
                        </div>
                    </div>
                </section>

                <div class="landing-scroll-cue">
                    <v-btn
                        aria-label="Scroll to how it works"
                        class="landing-scroll-cue__btn"
                        color="on-surface"
                        icon="mdi-chevron-down"
                        size="small"
                        variant="text"
                        @click="scrollToHowItWorks"
                    />
                </div>
            </div>
        </div>

        <main>
            <LandingModesSection />

            <section class="landing-section landing-cta">
                <div class="landing-shell">
                    <div class="landing-cta__inner">
                        <h2 class="landing-section__heading mb-3">
                            Ready to organize your course?
                        </h2>
                        <p class="landing-section__lead text-body-1 mb-6">
                            Log in to upload your materials and map out your first Tech Tree.
                        </p>
                        <LoginProvider
                            :auto-check="false"
                            append-icon="mdi-arrow-right"
                            color="primary"
                            label="Log In"
                            size="large"
                        />
                    </div>
                </div>
            </section>
        </main>

        <footer class="landing-footer">
            <div class="landing-shell">
                <div class="d-flex align-center justify-space-between ga-3">
                    <span>© 2026 StudyPhoenix</span>

                    <a
                        :href="gitRef ? 'https://github.com/studyphoenix/frontend/compare/' + gitRef + '...main' : 'https://github.com/studyphoenix/frontend'"
                        target="_blank"
                        class="landing-footer__github d-inline-flex align-center ga-2"
                    >
                        <v-icon icon="mdi-source-branch" size="20" />
                        {{ version }}
                    </a>

                    <a
                        class="landing-footer__github d-inline-flex align-center ga-2"
                        href="https://github.com/studyphoenix"
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        <v-icon icon="mdi-github" size="20" />
                        <span>GitHub</span>
                    </a>
                </div>
            </div>
        </footer>
    </div>
</template>
