<script setup lang="ts">
    import type {
        ModelAsset,
        ModelFlashcard,
        ModelSubject,
        ModelSubtopic
    } from '@/ts/types/api';
    import {
        clampImportanceScore,
        computeNextImportanceScores,
        normalizeImportanceScore,
        solveFlashcardsIlp
    } from '@/ts/util/flashcard-ilp';
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import ChatView from '@/components/chat/ChatView.vue';
    import type {
        SubtopicFlashcard
    } from '@/composables/flashcards';
    import {
        evaluateFlashcardAnswer
    } from '@/ts/ai/flashcard-generator';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';
    import {
        useFlashcards
    } from '@/composables/flashcards';
    import {
        useRoute
    } from 'vue-router';
    import {
        useStateStore
    } from '@/stores/statestore';

    interface ActiveDeckCard extends ModelFlashcard {
        'subtopicId'?: number;
        'subtopicName'?: string;
    }

    const ILP_BATCH_SIZE = 4;
    const ILP_LAMBDA_CAP = 0.25;
    const props = defineProps<{
        'chatId': number | null;
        'chatName': string;
    }>();
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const route = useRoute();
    const stateStore = useStateStore();
    const {
        flashcards,
        subjectPot,
        loading,
        generating,
        error,
        loadFlashcards,
        loadSubjectFlashcardPot,
        generateAndSaveFlashcards,
        updateFlashcardScores,
        markFlashcardCompleted
    } = useFlashcards();
    const isSubjectScope = computed( () => route.query.scope === 'subject' );
    const activeSubjectId = computed<number | null>( () => {
        const fromQuery = Number( route.query.subjectId );

        if ( Number.isFinite( fromQuery ) && fromQuery > 0 ) {
            return fromQuery;
        }

        return stateStore.selectedSubject > 0 ? stateStore.selectedSubject : null;
    } );
    const activeSubtopicId = computed<number | null>( () => {
        if ( isSubjectScope.value ) {
            return null;
        }

        const fromQuery = Number( route.query.subtopicId );

        if ( Number.isFinite( fromQuery ) && fromQuery > 0 ) {
            return fromQuery;
        }

        return stateStore.selectedSubtopic > 0 ? stateStore.selectedSubtopic : null;
    } );
    const subtopic = ref<ModelSubtopic | null>( null );
    const subject = ref<ModelSubject | null>( null );
    const assets = ref<ModelAsset[]>( [] );
    const activeBatch = ref<ActiveDeckCard[]>( [] );
    const roundOutcomes = ref<Record<number, boolean>>( {} );
    const roundStartScores = ref<Record<number, number>>( {} );
    const currentIndex = ref( 0 );
    const userAnswer = ref( '' );
    const lastAttempt = ref( '' );
    const isStickyChatOpen = ref( false );
    const checking = ref( false );
    const feedbackBanner = ref<{
        'type': 'success' | 'error';
        'text': string;
    } | null>( null );
    const topicTitle = computed( () => {
        if ( isSubjectScope.value ) {
            return subject.value?.name || props.chatName || 'Subject Flashcards';
        }

        return subtopic.value?.name || props.chatName || 'Study Topic';
    } );
    const deckCards = computed<ActiveDeckCard[]>( () => {
        return isSubjectScope.value ? activeBatch.value : flashcards.value;
    } );
    const completedCount = computed( () => Math.min( currentIndex.value, deckCards.value.length ) );
    const correctCount = computed( () => {
        return deckCards.value.filter( card => roundOutcomes.value[card.id] === true ).length;
    } );
    const isCompleted = computed( () => deckCards.value.length > 0 && completedCount.value >= deckCards.value.length );
    const currentCard = computed<ActiveDeckCard | null>( () => deckCards.value[currentIndex.value] ?? null );
    const deckProgress = computed( () => {
        if ( deckCards.value.length === 0 ) {
            return 0;
        }

        return Math.round( ( completedCount.value / deckCards.value.length ) * 100 );
    } );
    const progressColor = computed( () => {
        if ( deckProgress.value >= 100 ) {
            return 'success';
        }

        if ( deckProgress.value > 0 ) {
            return 'primary';
        }

        return 'surface-variant';
    } );

    const loadTopicContext = async () => {
        assets.value = [];
        subtopic.value = null;
        subject.value = null;

        if ( isBackendless ) {
            return;
        }

        if ( isSubjectScope.value && activeSubjectId.value ) {
            try {
                const res = await request.get( `/subjects/get/${ activeSubjectId.value }` );

                if ( res.ok ) {
                    const data = await res.json() as ModelSubject;

                    subject.value = data;
                    assets.value = Array.isArray( data.assets ) ? data.assets : [];
                }
            } catch { /* optional context */ }

            return;
        }

        if ( !activeSubtopicId.value ) {
            return;
        }

        try {
            const res = await request.get( `/subtopics/get/${ activeSubtopicId.value }` );

            if ( res.ok ) {
                const data = await res.json() as ModelSubtopic;

                subtopic.value = data;
                assets.value = Array.isArray( data.assets ) ? data.assets : [];
            }
        } catch { /* optional context */ }
    };

    const resetRoundUiState = () => {
        currentIndex.value = 0;
        userAnswer.value = '';
        lastAttempt.value = '';
        isStickyChatOpen.value = false;
        feedbackBanner.value = null;
        roundOutcomes.value = {};
    };

    const selectNextIlpBatch = ( pot: SubtopicFlashcard[] ) => {
        resetRoundUiState();

        if ( pot.length === 0 ) {
            activeBatch.value = [];

            return;
        }

        const subtopicOf: Record<number, number> = {};
        const importance: Record<number, number> = {};
        const subtopicSet = new Set<number>();
        const cardById = new Map<number, SubtopicFlashcard>();

        for ( const card of pot ) {
            const normalized = normalizeImportanceScore( card.score );

            subtopicOf[card.id] = card.subtopicId;
            importance[card.id] = normalized;
            subtopicSet.add( card.subtopicId );
            cardById.set( card.id, {
                ...card,
                'score': normalized
            } );
        }

        roundStartScores.value = {
            ...importance
        };

        const result = solveFlashcardsIlp( {
            'flashcards': pot.map( c => c.id ),
            'subtopics': Array.from( subtopicSet ),
            subtopicOf,
            importance,
            'batchSize': ILP_BATCH_SIZE,
            'lambdaCap': ILP_LAMBDA_CAP
        } );

        activeBatch.value = result.selectedCardIds
            .map( id => cardById.get( id ) )
            .filter( ( card ): card is SubtopicFlashcard => card !== undefined )
            .sort( ( a, b ) => b.score - a.score );
    };

    const finalizeIlpRound = async () => {
        if ( !isSubjectScope.value || subjectPot.value.length === 0 ) {
            return;
        }

        const allIds = subjectPot.value.map( c => c.id );
        const selectedIds = activeBatch.value.map( c => c.id );
        const beforeMap: Record<number, number> = {};

        for ( const card of subjectPot.value ) {
            beforeMap[card.id] = roundStartScores.value[card.id] ?? normalizeImportanceScore( card.score );
        }

        const updatedScores = computeNextImportanceScores( {
            'flashcards': allIds,
            'selectedCardIds': selectedIds,
            'importance': beforeMap,
            'answeredCorrectly': roundOutcomes.value
        } );

        await updateFlashcardScores( updatedScores, null, props.chatId );
    };

    const initSession = async () => {
        resetRoundUiState();
        await loadTopicContext();

        if ( isSubjectScope.value && activeSubjectId.value ) {
            const pot = await loadSubjectFlashcardPot( activeSubjectId.value );

            selectNextIlpBatch( pot );

            return;
        }

        const existing = await loadFlashcards( activeSubtopicId.value, props.chatId );

        if ( existing.length === 0 ) {
            await generateAndSaveFlashcards( {
                'subtopicId': activeSubtopicId.value,
                'chatId': props.chatId,
                'topicName': topicTitle.value,
                'assetNames': assets.value.map( a => a.name ),
                'count': 4
            } );
        }

        const startScores: Record<number, number> = {};

        for ( const card of flashcards.value ) {
            startScores[card.id] = normalizeImportanceScore( card.score );
        }

        roundStartScores.value = startScores;
    };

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

    const recordAttemptOutcome = ( cardId: number, correct: boolean ) => {
        if ( !( cardId in roundOutcomes.value ) ) {
            roundOutcomes.value[cardId] = correct;
        } else if ( !correct ) {
            roundOutcomes.value[cardId] = false;
        }
    };

    const advanceToNextCard = async () => {
        const finishedCard = currentCard.value;

        feedbackBanner.value = null;
        isStickyChatOpen.value = false;
        userAnswer.value = '';
        lastAttempt.value = '';
        currentIndex.value++;

        if ( finishedCard ) {
            await markFlashcardCompleted( finishedCard.id, activeSubtopicId.value, props.chatId );
        }

        if ( currentIndex.value >= deckCards.value.length ) {
            if ( isSubjectScope.value ) {
                await finalizeIlpRound();
            } else {
                const updated: Record<number, number> = {};

                for ( const card of flashcards.value ) {
                    const base = roundStartScores.value[card.id] ?? normalizeImportanceScore( card.score );

                    updated[card.id] = roundOutcomes.value[card.id]
                        ? clampImportanceScore( base - 0.25 )
                        : clampImportanceScore( base + 0.30 );
                }

                await updateFlashcardScores( updated, activeSubtopicId.value, props.chatId );
            }
        }
    };

    const handleCheckAnswer = async () => {
        const card = currentCard.value;

        if ( !card || !userAnswer.value.trim() || checking.value ) {
            return;
        }

        const attempt = userAnswer.value.trim();

        checking.value = true;

        try {
            const result = await evaluateFlashcardAnswer( card, attempt );

            recordAttemptOutcome( card.id, result.correct );

            if ( result.correct ) {
                feedbackBanner.value = {
                    'type': 'success',
                    'text': result.feedback
                };
                setTimeout( () => {
                    void advanceToNextCard();
                }, 800 );
            } else {
                lastAttempt.value = attempt;
                feedbackBanner.value = {
                    'type': 'error',
                    'text': result.feedback
                };
                isStickyChatOpen.value = true;
            }
        } finally {
            checking.value = false;
        }
    };

    const openStickyChatForHelp = () => {
        if ( !currentCard.value ) {
            return;
        }

        recordAttemptOutcome( currentCard.value.id, false );
        lastAttempt.value = userAnswer.value.trim();
        feedbackBanner.value = null;
        isStickyChatOpen.value = true;
    };

    const handleGenerateMore = async () => {
        await generateAndSaveFlashcards( {
            'subtopicId': activeSubtopicId.value,
            'chatId': props.chatId,
            'topicName': topicTitle.value,
            'assetNames': assets.value.map( a => a.name ),
            'count': 4
        } );
    };

    const startNextRound = () => {
        if ( isSubjectScope.value ) {
            selectNextIlpBatch( subjectPot.value );

            return;
        }

        const startScores: Record<number, number> = {};

        for ( const card of flashcards.value ) {
            startScores[card.id] = normalizeImportanceScore( card.score );
        }

        roundStartScores.value = startScores;
        resetRoundUiState();
    };
</script>

<template>
    <div class="student-mode d-flex flex-column flex-grow-1 w-100">
        <div class="d-flex align-center justify-space-between w-100 mb-2 ga-4 flex-shrink-0">
            <div class="d-flex align-center ga-3">
                <v-btn
                    aria-label="Back to Tech Tree"
                    color="on-surface"
                    density="compact"
                    icon="mdi-arrow-left"
                    title="Back to Tech Tree"
                    to="/techtree"
                    variant="outlined"
                />

                <div>
                    <div class="text-caption text-medium-emphasis">
                        Student Mode
                    </div>
                    <h1 class="text-h6 font-weight-bold">
                        {{ topicTitle }}
                    </h1>
                </div>
            </div>

            <div class="d-flex align-center ga-3 mr-6">
                <v-btn
                    v-if="!isSubjectScope"
                    color="on-surface"
                    :disabled="loading"
                    :loading="generating"
                    prepend-icon="mdi-auto-fix"
                    size="small"
                    variant="outlined"
                    @click="handleGenerateMore"
                >
                    Generate More
                </v-btn>

                <div class="progress-block">
                    <div class="d-flex align-baseline justify-space-between ga-3 mb-1">
                        <span class="text-caption text-medium-emphasis">
                            Progress
                        </span>
                        <span class="text-body-2 font-weight-medium text-medium-emphasis">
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
            </div>
        </div>

        <v-alert
            v-if="error"
            class="mb-3 flex-shrink-0"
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
                        ? `No flashcards available for this subject yet. Start a Student Mode chat
on a subtopic first to generate flashcards.`
                        : 'No flashcards available yet.'
                }}
            </p>
            <v-btn
                v-if="isSubjectScope"
                color="on-surface"
                prepend-icon="mdi-arrow-left"
                to="/techtree"
                variant="tonal"
            >
                Back to Tech Tree
            </v-btn>
            <v-btn
                v-else
                color="on-surface"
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
                        color="on-surface"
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
                            color="on-surface"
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
                <ChatView :chat-id="chatId" />
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
    .student-mode {
        min-height: 0;
    }

    .progress-block {
        width: 180px;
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

        :deep(.v-container) {
            height: auto;
            flex: 1 1 auto;
            justify-content: flex-start;
            padding-top: 8px;
            padding-bottom: 0;
        }

        :deep(.v-container > .d-flex) {
            height: auto !important;
            flex: 1 1 auto;
        }

        :deep(.v-sheet.align-self-end) {
            position: relative;
        }
    }
</style>