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
    const textRedColor = computed( () => {
        return isDark.value ? 'red-lighten-2' : 'red-darken-3';
    } );

    const toggleTheme = () => {
        theme.toggle();
    };

    const scrollToHowItWorks = () => {
        document.getElementById( 'how-it-works' )?.scrollIntoView( {
            'behavior': 'smooth'
        } );
    };
</script>

<template>
    <div class="landing-page">
        <div class="landing-shell">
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

            <main>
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
                                color="red-darken-3"
                                label="Log In"
                                size="large"
                            />
                            <v-btn
                                :color="textRedColor"
                                size="large"
                                variant="text"
                                @click="scrollToHowItWorks"
                            >
                                How it works
                            </v-btn>
                        </div>
                    </div>
                </section>

                <LandingModesSection />
            </main>

            <footer class="landing-footer">
                <div class="d-flex align-center justify-space-between ga-3">
                    <span>© 2026 StudyPhoenix</span>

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
            </footer>
        </div>
    </div>
</template>
