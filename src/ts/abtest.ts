import {
    ref,
    watch
} from 'vue';

type SubtopicFormat = 'tech-tree' | 'naive-list';

export const AB_TEST_SUBJECT_1_NAME = 'Neuroinformatics';

export const AB_TEST_SUBJECT_2_NAME = 'Power Markets';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = 'Neural Plasticity';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = 'HPFC';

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

export const studyPhase = ref( 0 );

export const activeFormat = ref<SubtopicFormat>( 'naive-list' );

export const AB_TEST_ENABLED = import.meta.env.VITE_ENABLE_AB_TEST === 'true';

// fixed. set to false after studyPhase.value === 2, just after incrementing
export const abTestInProgress = ref( AB_TEST_ENABLED );

const STUDY_PHASE_KEY = 'sp-study-phase';
const TASK_PROMPT_SEEN_PHASE_KEY = 'sp-task-prompt-seen-phase';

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

export const loadPhase = () => {
    const phase = localStorage.getItem( STUDY_PHASE_KEY );

    if ( phase === '1' ) {
        studyPhase.value = 1;
        activeFormat.value = activeFormat.value === 'naive-list' ? 'tech-tree' : 'naive-list';
    } else if ( phase === '2' ) {
        abTestInProgress.value = false;
    } else if ( phase !== '0' ) {
        localStorage.setItem( STUDY_PHASE_KEY, '0' );
        localStorage.removeItem( TASK_PROMPT_SEEN_PHASE_KEY );
    }

    watch( studyPhase, () => {
        setTimeout( () => {
            localStorage.setItem( STUDY_PHASE_KEY, String( studyPhase.value ) );
        }, 500 );
    } );
};
