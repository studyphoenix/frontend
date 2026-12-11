import {
    type Ref,
    computed,
    ref
} from 'vue';

type SubtopicFormat = 'tech-tree' | 'naive-list';

// ── Constants ────────────────────────────────────────────────────
export const AB_TEST_SUBJECT_1_NAME = 'Neuroinformatics';

export const AB_TEST_SUBJECT_2_NAME = 'Power Markets';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = 'Neural Plasticity';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = 'HPFC';

export const AB_TEST_1_EXPECTED_MODE = 'professor';

export const AB_TEST_2_EXPECTED_MODE = 'professor';

export const AB_TEST_1_CORRECT: string[] = [
    'Resting Potentials',
    'CNNs',
    'ANNs'
];

export const AB_TEST_2_CORRECT: string[] = [
    'Electricity spot markets',
    'Portfolio management',
    'Balancing Groups'
];

export const AB_TEST_ENABLED = import.meta.env.VITE_ENABLE_AB_TEST === 'true';


// ── phase tracking ───────────────────────────────────────────────
export const phases = [
    'inactive',
    'instructions1',
    'task1',
    'questionnaire1',
    'instructions2',
    'questionnaire2',
    'done'
] as const;

export type StudyPhases = typeof phases[number];

export const currentAbStage: Ref<StudyPhases> = ref( 'inactive' );

// TODO: make sure that instructions1 is preloaded into currentAbStage if the user is ab test user
export const abTestInProgress = computed( () => currentAbStage.value === 'inactive' || currentAbStage.value === 'done' );

export const startAbTest = () => {
    currentAbStage.value = 'instructions1';
};

export const goToNextStage = () => {
    if ( currentAbStage.value === 'inactive' ) return;

    const idx = phases.indexOf( currentAbStage.value );

    if ( idx >= phases.length - 1 ) return;

    currentAbStage.value = phases[idx + 1];
};

/** This is automatically set and is a readonly ComputedRef */
export const showTechTree = computed( () => true );

// TODO: store the stage in local storage and load it again


// ── Everything below this line will go ───────────────────────────

export const activeFormat = ref<SubtopicFormat>( 'naive-list' );

export const studyPhase = ref( 0 );

const TASK_PROMPT_SEEN_PHASE_KEY = 'sp-task-prompt-seen-phase';
const QUESTIONNAIRE_ANSWERED_PHASE_KEY = 'sp-questionnaire-answered-phase';

export const hasAnsweredQuestionnaireForPhase = ( phase: number ): boolean => {
    if ( phase === 0 ) {
        return true;
    } else {
        return localStorage.getItem( QUESTIONNAIRE_ANSWERED_PHASE_KEY ) === String( phase );
    }
};

export const markQuestionnaireAsAnsweredForPhase = ( phase: number ) => {
    localStorage.setItem( QUESTIONNAIRE_ANSWERED_PHASE_KEY, String( phase ) );
};

export const hasSeenTaskPromptForPhase = ( phase: number ): boolean => {
    try {
        return localStorage.getItem( TASK_PROMPT_SEEN_PHASE_KEY ) === String( phase );
    } catch {
        return false;
    }
};

export const markTaskPromptSeen = ( phase: number ) => {
    try {
        localStorage.setItem( TASK_PROMPT_SEEN_PHASE_KEY, String( phase ) );
    } catch { /* */ }
};
