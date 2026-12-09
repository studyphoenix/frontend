<script setup lang="ts">
    interface ModeCard {
        'title': string;
        'subtitle': string;
        'description': string;
        'icon': string;
        'accent': string;
    }

    interface WorkflowStep {
        'step': number;
        'title': string;
        'description': string;
        'icon': string;
    }

    const studyModes: ModeCard[] = [
        {
            'title': 'Professor Mode',
            'subtitle': 'Guided explanations',
            'description': 'Learn subtopics step by step with Socratic explanations and comprehension checkpoints grounded in your uploaded files.',
            'icon': 'mdi-school-outline',
            'accent': 'primary'
        },
        {
            'title': 'Student Mode',
            'subtitle': 'Smart flashcards',
            'description': 'Review spaced repetition flashcards and run focused study sessions that prioritize the concepts you need most.',
            'icon': 'mdi-cards-outline',
            'accent': 'warning'
        },
        {
            'title': 'Detective Mode',
            'subtitle': 'Progressive hints',
            'description': 'Tackle exercises with incremental clues that guide your reasoning instead of handing over the final answer immediately.',
            'icon': 'mdi-magnify',
            'accent': 'info'
        }
    ];
    const workflowSteps: WorkflowStep[] = [
        {
            'step': 1,
            'title': 'Upload your materials',
            'description': 'Attach lecture slides, PDFs, notes or code files to organize each course by subject.',
            'icon': 'mdi-file-upload-outline'
        },
        {
            'step': 2,
            'title': 'Generate your Tech Tree',
            'description': 'Turn raw course materials into an interactive prerequisite graph so you know what to study first.',
            'icon': 'mdi-sitemap-outline'
        },
        {
            'step': 3,
            'title': 'Master each subtopic',
            'description': 'Open Professor, Student or Detective mode on any node and track your mastery as you progress.',
            'icon': 'mdi-chat-processing-outline'
        }
    ];
</script>

<template>
    <section class="landing-section">
        <div class="mb-6">
            <h2 class="landing-section__heading mb-2">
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
                    class="landing-card pa-5"
                    rounded="xl"
                    variant="tonal"
                >
                    <div class="d-flex align-center ga-3 mb-4">
                        <v-avatar
                            :color="mode.accent"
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

                    <p class="text-body-2 text-medium-emphasis mb-0">
                        {{ mode.description }}
                    </p>
                </v-card>
            </v-col>
        </v-row>
    </section>

    <section id="how-it-works" class="landing-section">
        <div class="mb-6">
            <h2 class="landing-section__heading mb-2">
                How StudyPhoenix works
            </h2>
            <p class="landing-section__lead text-body-1 mb-0">
                Go from scattered lecture files to a clear, dependency ordered study plan in three steps.
            </p>
        </div>

        <v-row>
            <v-col
                v-for="item in workflowSteps"
                :key="item.step"
                cols="12"
                md="4"
            >
                <v-sheet class="landing-step pa-5" rounded="xl">
                    <div class="d-flex align-center justify-space-between mb-4">
                        <span class="landing-step__badge">
                            {{ item.step }}
                        </span>
                        <v-icon color="medium-emphasis" :icon="item.icon" size="22" />
                    </div>
                    <h3 class="text-subtitle-1 font-weight-bold mb-2">
                        {{ item.title }}
                    </h3>
                    <p class="text-body-2 text-medium-emphasis mb-0">
                        {{ item.description }}
                    </p>
                </v-sheet>
            </v-col>
        </v-row>
    </section>
</template>
