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
    ref
} from 'vue';
import type {
    SubtopicFlashcard
} from '@/composables/flashcards';
import {
    createSampleSubjects
} from '@/composables/techtree-sample';
import {
    evaluateFlashcardAnswer
} from '@/ts/ai/flashcard-generator';
import logger from '@/ts/logger';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';
import {
    useFlashcards
} from '@/composables/flashcards';
import {
    useStateStore
} from '@/stores/statestore';

export interface ActiveDeckCard extends ModelFlashcard {
    'subtopicId'?: number;
    'subtopicName'?: string;
}

export interface StudentModeOptions {
    'chatId': () => number | null;
    'chatName': () => string;
    'subjectId': () => number | null;
    'subtopicId': () => number | null;
    'isSubjectScope': () => boolean;
}

const ILP_BATCH_SIZE = 4;
const ILP_LAMBDA_CAP = 0.25;

export const useStudentMode = ( options: StudentModeOptions ) => {
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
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
    const subtopic = ref<ModelSubtopic | null>( null );
    const subject = ref<ModelSubject | null>( null );
    const assets = ref<ModelAsset[]>( [] );
    const activeBatch = ref<ActiveDeckCard[]>( [] );
    const roundOutcomes = ref<Record<number, boolean>>( {} );
    const roundStartScores = ref<Record<number, number>>( {} );
    const currentIndex = ref( 0 );
    const userAnswer = ref( '' );
    const lastAttempt = ref( '' );
    const lastFeedback = ref( '' );
    const isStickyChatOpen = ref( false );
    const chatOpenedForCard = ref( false );
    const checking = ref( false );
    const feedbackBanner = ref<{
        'type': 'success' | 'error';
        'text': string;
    } | null>( null );
    const topicTitle = computed( () => {
        if ( options.isSubjectScope() ) {
            return subject.value?.name || options.chatName() || 'Subject Flashcards';
        }

        return subtopic.value?.name || options.chatName() || 'Study Topic';
    } );
    const deckCards = computed<ActiveDeckCard[]>( () => {
        return options.isSubjectScope() ? activeBatch.value : flashcards.value;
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

        return deckProgress.value > 0 ? 'primary' : 'surface-variant';
    } );
    const flashcardChatContext = computed( (): string => {
        const card = currentCard.value;

        if ( !card ) {
            return '';
        }

        const lines: string[] = [ 'Active flashcard context (the student is currently practicing this card and opened chat for help):' ];
        const subjectName = subject.value?.name?.trim();
        const subtopicName = ( card.subtopicName || subtopic.value?.name || '' ).trim();

        if ( subjectName ) {
            lines.push( `- Subject: ${ subjectName }` );
        }

        if ( subtopicName && subtopicName.toLowerCase() !== subjectName?.toLowerCase() ) {
            lines.push( `- Subtopic: ${ subtopicName }` );
        }

        lines.push( `- Flashcard Title: ${ card.name }` );
        lines.push( `- Flashcard Question: ${ card.content }` );

        if ( lastAttempt.value.trim() ) {
            lines.push( `- Student's Previous Attempt: ${ lastAttempt.value.trim() }` );
        }

        if ( lastFeedback.value.trim() ) {
            lines.push( `- Grading Feedback: ${ lastFeedback.value.trim() }` );
        }

        lines.push(
            'Use this flashcard context (and any attached study materials) to help the student understand the concept, address any mistakes in their attempt if provided, and guide them toward the solution without simply giving away the bare answer unless they explicitly ask for it.'
        );

        return lines.join( '\n' );
    } );

    const snapshotScores = ( cards: ModelFlashcard[] ) => {
        const scores: Record<number, number> = {};

        for ( const card of cards ) {
            scores[card.id] = normalizeImportanceScore( card.score );
        }

        roundStartScores.value = scores;
    };

    const clearChatHistory = async ( chatId: number | null ): Promise<void> => {
        if ( isBackendless || chatId === null || chatId <= 0 ) {
            return;
        }

        try {
            await request.deleteRequest( `/chats/clear/${ chatId }` );
        } catch { /* non-blocking */ }
    };

    const loadTopicContext = async () => {
        assets.value = [];
        subtopic.value = null;
        subject.value = null;

        if ( isBackendless ) {
            subject.value = createSampleSubjects()[0] ?? null;
            assets.value = [ {
                'id': 101,
                'name': 'Lecture Script Week 1',
                'mediaType': 'application/pdf',
                'icon': 'mdi-file-document-multiple',
                'updatedAt': new Date().toISOString()
            } ];

            return;
        }

        const collected: ModelAsset[] = [];
        const seenIds = new Set<number>();
        const subtopicId = !options.isSubjectScope() ? options.subtopicId() : null;
        const rawSubjectId = options.subjectId();
        const resolvedSubjectId = rawSubjectId && rawSubjectId > 0 ? rawSubjectId : null;

        const collectAssets = ( list?: ModelAsset[] ) => {
            for ( const asset of list ?? [] ) {
                if ( !seenIds.has( asset.id ) ) {
                    seenIds.add( asset.id );
                    collected.push( asset );
                }
            }
        };

        if ( resolvedSubjectId ) {
            stateStore.selectedSubject = resolvedSubjectId;

            try {
                const res = await request.get( `/subjects/get/${ resolvedSubjectId }` );

                if ( res.ok ) {
                    subject.value = await res.json() as ModelSubject;
                    collectAssets( subject.value.assets );
                }
            } catch { /* optional context */ }
        }

        if ( subtopicId ) {
            try {
                const res = await request.get( `/subtopics/get/${ subtopicId }` );

                if ( res.ok ) {
                    subtopic.value = await res.json() as ModelSubtopic;
                    collectAssets( subtopic.value.assets );
                }
            } catch { /* optional context */ }
        }

        assets.value = collected;
    };

    const resetRoundUiState = () => {
        currentIndex.value = 0;
        userAnswer.value = '';
        lastAttempt.value = '';
        lastFeedback.value = '';
        isStickyChatOpen.value = false;
        chatOpenedForCard.value = false;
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
        if ( !options.isSubjectScope() || subjectPot.value.length === 0 ) {
            return;
        }

        const beforeMap: Record<number, number> = {};

        for ( const card of subjectPot.value ) {
            beforeMap[card.id] = roundStartScores.value[card.id] ?? normalizeImportanceScore( card.score );
        }

        const updatedScores = computeNextImportanceScores( {
            'flashcards': subjectPot.value.map( c => c.id ),
            'selectedCardIds': activeBatch.value.map( c => c.id ),
            'importance': beforeMap,
            'answeredCorrectly': roundOutcomes.value
        } );

        await updateFlashcardScores( updatedScores, null, options.chatId() );
    };

    const initSession = async () => {
        resetRoundUiState();
        await Promise.all( [
            clearChatHistory( options.chatId() ),
            loadTopicContext()
        ] );

        if ( options.isSubjectScope() && options.subjectId() ) {
            const pot = await loadSubjectFlashcardPot( options.subjectId()! );

            selectNextIlpBatch( pot );
            logger.logFlashcardEvent( 'session-start', {
                'scope': 'subject',
                'subjectId': options.subjectId(),
                'potSize': pot.length,
                'deckSize': activeBatch.value.length
            } );

            return;
        }

        const existing = await loadFlashcards( options.subtopicId(), options.chatId() );

        if ( existing.length === 0 ) {
            await generateAndSaveFlashcards( {
                'subtopicId': options.subtopicId(),
                'chatId': options.chatId(),
                'subjectName': subject.value?.name,
                'topicName': topicTitle.value,
                'assetNames': assets.value.map( a => a.name ),
                'assets': assets.value,
                'count': 4
            } );
        }

        snapshotScores( flashcards.value );
        logger.logFlashcardEvent( 'session-start', {
            'scope': 'subtopic',
            'subtopicId': options.subtopicId(),
            'deckSize': flashcards.value.length
        } );
    };

    const recordAttemptOutcome = ( cardId: number, correct: boolean ) => {
        if ( !( cardId in roundOutcomes.value ) || !correct ) {
            roundOutcomes.value[cardId] = correct;
        }
    };

    const advanceToNextCard = async () => {
        const finishedCard = currentCard.value;
        const shouldClearChat = chatOpenedForCard.value;

        feedbackBanner.value = null;
        isStickyChatOpen.value = false;
        chatOpenedForCard.value = false;
        userAnswer.value = '';
        lastAttempt.value = '';
        lastFeedback.value = '';

        if ( shouldClearChat ) {
            await clearChatHistory( options.chatId() );
        }

        currentIndex.value++;

        if ( finishedCard ) {
            logger.logFlashcardEvent( 'card-complete', {
                'scope': options.isSubjectScope() ? 'subject' : 'subtopic',
                'cardId': finishedCard.id,
                'correct': roundOutcomes.value[finishedCard.id] === true,
                'usedHelpChat': shouldClearChat
            } );
            await markFlashcardCompleted( finishedCard.id, options.subtopicId(), options.chatId() );
        }

        if ( currentIndex.value >= deckCards.value.length ) {
            logger.logFlashcardEvent( 'round-complete', {
                'scope': options.isSubjectScope() ? 'subject' : 'subtopic',
                'deckSize': deckCards.value.length,
                'correctCount': correctCount.value
            } );

            if ( options.isSubjectScope() ) {
                await finalizeIlpRound();
            } else {
                const updated: Record<number, number> = {};

                for ( const card of flashcards.value ) {
                    const base = roundStartScores.value[card.id] ?? normalizeImportanceScore( card.score );

                    updated[card.id] = roundOutcomes.value[card.id]
                        ? clampImportanceScore( base - 0.25 )
                        : clampImportanceScore( base + 0.30 );
                }

                await updateFlashcardScores( updated, options.subtopicId(), options.chatId() );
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
            const result = await evaluateFlashcardAnswer( card, attempt, assets.value );

            recordAttemptOutcome( card.id, result.correct );
            logger.logFlashcardEvent( 'answer-check', {
                'scope': options.isSubjectScope() ? 'subject' : 'subtopic',
                'cardId': card.id,
                'correct': result.correct,
                'attemptLen': attempt.length
            } );

            if ( result.correct ) {
                lastFeedback.value = '';
                feedbackBanner.value = {
                    'type': 'success',
                    'text': result.feedback
                };
                setTimeout( () => {
                    void advanceToNextCard();
                }, 800 );
            } else {
                lastAttempt.value = attempt;
                lastFeedback.value = result.feedback;
                feedbackBanner.value = {
                    'type': 'error',
                    'text': result.feedback
                };
                isStickyChatOpen.value = true;
                chatOpenedForCard.value = true;
            }
        } finally {
            checking.value = false;
        }
    };

    const openStickyChatForHelp = () => {
        if ( !currentCard.value ) {
            return;
        }

        logger.logFlashcardEvent( 'help-chat', {
            'scope': options.isSubjectScope() ? 'subject' : 'subtopic',
            'cardId': currentCard.value.id
        } );
        recordAttemptOutcome( currentCard.value.id, false );
        lastAttempt.value = userAnswer.value.trim();
        lastFeedback.value = '';
        feedbackBanner.value = null;
        isStickyChatOpen.value = true;
        chatOpenedForCard.value = true;
    };

    const handleGenerateMore = async () => {
        await generateAndSaveFlashcards( {
            'subtopicId': options.subtopicId(),
            'chatId': options.chatId(),
            'subjectName': subject.value?.name,
            'topicName': topicTitle.value,
            'assetNames': assets.value.map( a => a.name ),
            'assets': assets.value,
            'count': 4
        } );
    };

    const startNextRound = () => {
        if ( options.isSubjectScope() ) {
            selectNextIlpBatch( subjectPot.value );
            logger.logFlashcardEvent( 'next-round', {
                'scope': 'subject',
                'deckSize': deckCards.value.length
            } );

            return;
        }

        snapshotScores( flashcards.value );
        resetRoundUiState();
        logger.logFlashcardEvent( 'next-round', {
            'scope': 'subtopic',
            'deckSize': deckCards.value.length
        } );
    };

    return {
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
    };
};