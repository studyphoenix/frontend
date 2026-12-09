<script setup lang="ts">
    import {
        computed
    } from 'vue';
    import {
        useTheme
    } from 'vuetify';

    interface WorkflowStep {
        'number': string;
        'title': string;
        'description': string;
    }

    interface ModeCard {
        'title': string;
        'subtitle': string;
        'description': string;
        'icon': string;
        'points': string[];
    }

    interface CoursePillar {
        'title': string;
        'description': string;
    }

    const theme = useTheme();
    const isDark = computed( () => theme.global.current.value.dark );
    const iconRedColor = computed( () => {
        return isDark.value ? 'red-lighten-1' : 'red-darken-3';
    } );
    const workflowSteps: WorkflowStep[] = [
        {
            'number': '01',
            'title': 'Upload your materials',
            'description': 'Attach lecture slides, PDFs, notes or code files to organize each course by subject.'
        },
        {
            'number': '02',
            'title': 'Generate your Tech Tree',
            'description': 'Turn course files into an interactive prerequisite graph so you always see what comes first.'
        },
        {
            'number': '03',
            'title': 'Master each subtopic',
            'description': 'Open any node in Professor, Student or Detective mode and track your mastery as you go.'
        }
    ];
    const studyModes: ModeCard[] = [
        {
            'title': 'Professor Mode',
            'subtitle': 'Guided explanations',
            'description': 'Learn concepts directly from your own lecture files.',
            'icon': 'mdi-school-outline',
            'points': [
                'Side by side file viewer',
                'Built in mastery checkpoints'
            ]
        },
        {
            'title': 'Student Mode',
            'subtitle': 'Active recall',
            'description': 'Review flashcards focused on the topics you need most.',
            'icon': 'mdi-cards-outline',
            'points': [
                'Topic based flashcards',
                'Spaced review sessions'
            ]
        },
        {
            'title': 'Detective Mode',
            'subtitle': 'Progressive hints',
            'description': 'Solve exercises with clues instead of instant answers.',
            'icon': 'mdi-magnify',
            'points': [
                'Step by step hints',
                'Source only toggle'
            ]
        }
    ];
    const coursePillars: CoursePillar[] = [
        {
            'title': 'Prerequisite Tech Trees',
            'description': 'See how topics depend on each other across an entire course instead of digging through flat folders.'
        },
        {
            'title': 'Grounded in Your Materials',
            'description': 'Keep explanations, hints and flashcards tied to your own lecture slides, notes and exercise sheets.'
        },
        {
            'title': 'Your Pace and Control',
            'description': 'Switch modes anytime, expand your tree as new lectures arrive and choose how much guidance you want.'
        }
    ];
</script>

<template>
    <section id="how-it-works" class="landing-section landing-section--tinted">
        <div class="landing-shell">
            <div class="landing-section__header">
                <h2 class="landing-section__heading mb-3">
                    How StudyPhoenix works
                </h2>
                <p class="landing-section__lead text-body-1 mb-0">
                    Go from scattered lecture files to a clear study path in three steps.
                </p>
            </div>

            <div class="landing-flow">
                <div
                    v-for="item in workflowSteps"
                    :key="item.number"
                    class="landing-flow__step"
                >
                    <div class="landing-flow__head">
                        <span class="landing-flow__number">{{ item.number }}</span>
                        <span aria-hidden="true" class="landing-flow__line"></span>
                    </div>

                    <h3 class="text-h6 font-weight-bold mb-2">
                        {{ item.title }}
                    </h3>
                    <p class="text-body-2 text-medium-emphasis mb-0">
                        {{ item.description }}
                    </p>
                </div>
            </div>
        </div>
    </section>

    <section class="landing-section">
        <div class="landing-shell">
            <div class="landing-section__header">
                <h2 class="landing-section__heading mb-3">
                    Three modes built for how students actually study
                </h2>
                <p class="landing-section__lead text-body-1 mb-0">
                    Switch freely between guided tutoring, active recall and problem solving for every topic in your course.
                </p>
            </div>

            <v-row>
                <v-col
                    v-for="mode in studyModes"
                    :key="mode.title"
                    cols="12"
                    md="4"
                >
                    <v-card
                        class="landing-card pa-6"
                        rounded="xl"
                        variant="flat"
                    >
                        <div class="d-flex align-center ga-3 mb-4">
                            <v-avatar
                                :color="iconRedColor"
                                rounded="lg"
                                size="44"
                                variant="tonal"
                            >
                                <v-icon :icon="mode.icon" size="24" />
                            </v-avatar>
                            <div>
                                <div class="text-h6 font-weight-bold">
                                    {{ mode.title }}
                                </div>
                                <div class="text-caption text-medium-emphasis">
                                    {{ mode.subtitle }}
                                </div>
                            </div>
                        </div>

                        <p class="text-body-2 text-medium-emphasis mb-4">
                            {{ mode.description }}
                        </p>

                        <ul class="landing-card__points text-body-2">
                            <li v-for="point in mode.points" :key="point">
                                {{ point }}
                            </li>
                        </ul>
                    </v-card>
                </v-col>
            </v-row>
        </div>
    </section>

    <section class="landing-section landing-section--tinted">
        <div class="landing-shell">
            <div class="landing-section__header">
                <h2 class="landing-section__heading mb-3">
                    Built around how courses actually connect
                </h2>
                <p class="landing-section__lead text-body-1 mb-0">
                    Designed to keep prerequisites, materials and practice in one structured place.
                </p>
            </div>

            <v-row>
                <v-col
                    v-for="pillar in coursePillars"
                    :key="pillar.title"
                    cols="12"
                    md="4"
                >
                    <div class="landing-pillar">
                        <h3 class="text-subtitle-1 font-weight-bold mb-2">
                            {{ pillar.title }}
                        </h3>
                        <p class="text-body-2 text-medium-emphasis mb-0">
                            {{ pillar.description }}
                        </p>
                    </div>
                </v-col>
            </v-row>
        </div>
    </section>
</template>
