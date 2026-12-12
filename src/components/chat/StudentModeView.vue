<script setup lang="ts">
    import {
        computed,
        watch
    } from 'vue';
    import ChatModeShell from '@/components/chat/ChatModeShell.vue';
    import ChatView from '@/components/chat/ChatView.vue';
    import {
        useRoute
    } from 'vue-router';
    import {
        useStateStore
    } from '@/stores/statestore';
    import {
        useStudentMode
    } from '@/composables/student-mode';

    const props = defineProps<{
        'chatId': number | null;
        'chatName': string;
    }>();
    const route = useRoute();
    const stateStore = useStateStore();

    const resolvePositiveId = ( queryVal: unknown, fallback: number ): number | null => {
        const fromQuery = Number( queryVal );

        if ( Number.isFinite( fromQuery ) && fromQuery > 0 ) {
            return fromQuery;
        }

        return fallback > 0 ? fallback : null;
    };

    const isSubjectScope = computed( () => route.query.scope === 'subject' );
    const activeSubjectId = computed( () => resolvePositiveId( route.query.subjectId, stateStore.selectedSubject ) );
    const activeSubtopicId = computed( () => {
        return isSubjectScope.value ? null : resolvePositiveId( route.query.subtopicId, stateStore.selectedSubtopic );
    } );
    const {
        loading,
        generating,
        error,
        assets,
        userAnswer,
        lastAttempt,
        isStickyChatOpen,
        checking,
        feedbackBanner,
        topicTitle,
        deckCards,
        completedCount,
        correctCount,
        isCompleted,
        currentCard,
        currentIndex,
        deckProgress,
        progressColor,
        flashcardChatContext,
        initSession,
        advanceToNextCard,
        handleCheckAnswer,
        openStickyChatForHelp,
        handleGenerateMore,
        startNextRound
    } = useStudentMode( {
        'chatId': () => props.chatId,
        'chatName': () => props.chatName,
        'subjectId': () => activeSubjectId.value,
        'subtopicId': () => activeSubtopicId.value,
        'isSubjectScope': () => isSubjectScope.value
    } );

    watch( [
        () => props.chatId,
        activeSubtopicId,
        activeSubjectId,
        isSubjectScope
    ], () => {
        initSession();
    }, {
        'immediate': true
    } );
</script>

<template>
    <ChatModeShell
        :subtitle="!isSubjectScope && topicTitle !== props.chatName ? props.chatName : undefined"
        :title="topicTitle"
    >
        <template #actions>
            <div class="progress-block">
                <div class="d-flex align-baseline justify-space-between ga-3 mb-1">
                    <span class="text-caption text-medium-emphasis">
                        Progress
                    </span>
                    <span class="text-caption font-weight-medium text-medium-emphasis">
                        {{ completedCount }} / {{ deckCards.length }}
                    </span>
                </div>

                <v-progress-linear
                    :chunk-gap="0"
                    :color="progressColor"
                    height="4"
                    :model-value="deckProgress"
                    rounded
                    :stop-indicator="false"
                />
            </div>

            <v-btn
                v-if="!isSubjectScope"
                color="on-surface"
                :disabled="loading"
                height="40"
                :loading="generating"
                prepend-icon="mdi-auto-fix"
                variant="outlined"
                @click="handleGenerateMore"
            >
                Generate More
            </v-btn>
        </template>

        <div class="student-body d-flex flex-column flex-grow-1 pa-5">
            <v-alert
                v-if="error"
                class="mb-3 flex-0-0"
                density="compact"
                :icon="false"
                type="error"
                variant="tonal"
            >
                {{ error }}
            </v-alert>

            <div
                v-if="loading || ( generating && deckCards.length === 0 )"
                class="d-flex flex-column align-center justify-center flex-grow-1 ga-3 text-medium-emphasis"
            >
                <v-progress-circular indeterminate />
                <span class="text-body-2">
                    {{ generating ? 'Preparing flashcards...' : 'Loading flashcards...' }}
                </span>
            </div>

            <div
                v-else-if="deckCards.length === 0"
                class="d-flex flex-column align-center justify-center flex-grow-1 ga-3 text-medium-emphasis text-center px-4"
            >
                <p class="text-body-2 mb-0">
                    {{
                        isSubjectScope
                            ? 'No flashcards available for this subject yet. Start a Student Mode chat '
                                + 'on a subtopic first to generate flashcards.'
                            : 'No flashcards available yet.'
                    }}
                </p>
                <v-btn
                    v-if="isSubjectScope"
                    color="on-surface"
                    prepend-icon="mdi-arrow-left"
                    to="/techtree"
                    variant="outlined"
                >
                    Back to Tech Tree
                </v-btn>
                <v-btn
                    v-else
                    color="primary"
                    :loading="generating"
                    prepend-icon="mdi-auto-fix"
                    variant="tonal"
                    @click="handleGenerateMore"
                >
                    Generate Flashcards
                </v-btn>
            </div>

            <div
                v-else-if="isCompleted"
                class="d-flex flex-column align-center justify-center flex-grow-1"
            >
                <v-sheet
                    class="surface-card pa-6 text-center"
                    max-width="480"
                    rounded="lg"
                    width="100%"
                >
                    <v-icon
                        class="mb-3"
                        color="success"
                        icon="mdi-check-circle"
                        size="48"
                    />

                    <h2 class="text-h5 font-weight-bold mb-2">
                        Session Complete
                    </h2>

                    <p class="text-body-2 text-medium-emphasis mb-6">
                        {{ correctCount }} out of {{ deckCards.length }} cards correct.
                    </p>

                    <div class="d-flex justify-center ga-2">
                        <v-btn
                            color="primary"
                            prepend-icon="mdi-refresh"
                            variant="tonal"
                            @click="startNextRound"
                        >
                            {{ isSubjectScope ? 'Next Round' : 'Restart' }}
                        </v-btn>

                        <v-btn
                            color="on-surface"
                            prepend-icon="mdi-arrow-left"
                            to="/techtree"
                            variant="outlined"
                        >
                            Back to Tech Tree
                        </v-btn>
                    </div>
                </v-sheet>
            </div>

            <div
                v-else-if="currentCard && !isStickyChatOpen"
                class="d-flex flex-column align-center justify-center flex-grow-1"
            >
                <div class="w-100" style="max-width: 720px;">
                    <v-sheet
                        class="surface-card pa-6 mb-4"
                        rounded="lg"
                    >
                        <div class="d-flex align-center justify-space-between ga-2 mb-2 flex-wrap">
                            <span class="text-caption text-medium-emphasis">
                                {{ currentCard.name }} · Card {{ currentIndex + 1 }} of {{ deckCards.length }}
                            </span>

                            <v-chip
                                v-if="currentCard.subtopicName"
                                color="primary"
                                size="x-small"
                                variant="tonal"
                            >
                                {{ currentCard.subtopicName }}
                            </v-chip>
                        </div>

                        <p class="text-body-1 mb-0">
                            {{ currentCard.content }}
                        </p>
                    </v-sheet>

                    <v-alert
                        v-if="feedbackBanner"
                        class="mb-4"
                        closable
                        density="compact"
                        :icon="false"
                        :type="feedbackBanner.type"
                        variant="tonal"
                        @click:close="feedbackBanner = null"
                    >
                        {{ feedbackBanner.text }}

                        <template #close="{ props: closeProps }">
                            <v-btn
                                v-bind="closeProps"
                                :color="feedbackBanner.type"
                            />
                        </template>
                    </v-alert>

                    <v-textarea
                        v-model="userAnswer"
                        auto-grow
                        label="Your answer"
                        placeholder="Write your answer in your own words..."
                        rows="3"
                        variant="outlined"
                        @keydown.ctrl.enter="handleCheckAnswer"
                    />

                    <div class="d-flex align-center justify-space-between ga-3">
                        <v-btn
                            color="medium-emphasis"
                            prepend-icon="mdi-chat-question-outline"
                            variant="text"
                            @click="openStickyChatForHelp"
                        >
                            Ask AI
                        </v-btn>

                        <v-btn
                            color="primary"
                            :disabled="!userAnswer.trim()"
                            :loading="checking"
                            variant="tonal"
                            @click="handleCheckAnswer"
                        >
                            Check Answer
                        </v-btn>
                    </div>
                </div>
            </div>

            <div
                v-else-if="currentCard && isStickyChatOpen"
                class="sticky-chat-layout d-flex flex-column flex-grow-1 overflow-y-auto"
            >
                <div class="sticky-question-wrapper pb-2">
                    <v-sheet
                        class="surface-card mx-auto pa-3"
                        max-width="920"
                        rounded="lg"
                    >
                        <div class="d-flex align-start justify-space-between ga-3">
                            <div class="flex-grow-1">
                                <div class="text-caption text-medium-emphasis">
                                    {{ currentCard.name }}
                                    <template v-if="currentCard.subtopicName">
                                        · {{ currentCard.subtopicName }}
                                    </template>
                                    · Card {{ currentIndex + 1 }} of {{ deckCards.length }}
                                </div>

                                <p class="text-body-2 font-weight-medium mb-0">
                                    {{ currentCard.content }}
                                </p>

                                <p
                                    v-if="lastAttempt"
                                    class="text-caption text-medium-emphasis mt-1 mb-0"
                                >
                                    Your answer: {{ lastAttempt }}
                                </p>
                            </div>

                            <v-btn
                                class="flex-shrink-0"
                                color="primary"
                                append-icon="mdi-arrow-right"
                                size="small"
                                variant="tonal"
                                @click="advanceToNextCard"
                            >
                                Next Card
                            </v-btn>
                        </div>

                        <v-alert
                            v-if="feedbackBanner"
                            class="mt-2"
                            closable
                            density="compact"
                            :icon="false"
                            :type="feedbackBanner.type"
                            variant="tonal"
                            @click:close="feedbackBanner = null"
                        >
                            {{ feedbackBanner.text }}

                            <template #close="{ props: closeProps }">
                                <v-btn
                                    v-bind="closeProps"
                                    :color="feedbackBanner.type"
                                />
                            </template>
                        </v-alert>
                    </v-sheet>
                </div>

                <div class="chat-slot flex-grow-1 d-flex flex-column">
                    <ChatView
                        :key="currentCard.id"
                        :assets="assets"
                        :chat-id="chatId"
                        :context-prompt="flashcardChatContext"
                    />
                </div>
            </div>
        </div>
    </ChatModeShell>
</template>

<style scoped lang="scss">
    .student-body {
        min-height: 0;
        overflow: hidden;
    }

    .progress-block {
        width: 176px;
    }

    .surface-card {
        background-color: rgb(var(--v-theme-surface));
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    }

    .sticky-question-wrapper {
        position: sticky;
        top: 0;
        z-index: 10;
        background-color: rgb(var(--v-theme-background));
    }

    .chat-slot {
        min-height: 0;
        width: 100%;
        max-width: 920px;
        margin: 0 auto;

        :deep(.v-container) {
            height: auto;
            flex: 1 1 auto;
            justify-content: flex-start;
            padding-top: 8px;
            padding-bottom: 0;
        }

        :deep(.chat-messages) {
            height: auto !important;
            flex: 1 1 auto;
        }

        :deep(.chat-composer) {
            flex: 0 0 auto;
        }

        :deep(.v-sheet.align-self-end) {
            position: relative;
        }
    }
</style>