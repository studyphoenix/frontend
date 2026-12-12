import {
    type Ref,
    computed,
    ref,
    watch
} from 'vue';
import logger from '@/ts/logger';
import router from '@/router';
import {
    useStateStore
} from '@/stores/statestore';

// ── Constants ────────────────────────────────────────────────────
export const AB_TEST_SUBJECT_1_NAME = 'Neuroinformatics';

export const AB_TEST_SUBJECT_2_NAME = 'Power Markets';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = 'Neural Plasticity';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = 'HPFC';

export const AB_TEST_1_EXPECTED_MODE = 1;

export const AB_TEST_2_EXPECTED_MODE = 1;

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

const AB_TEST_STAGE_KEY = 'sp-ab-test-stage';
const AB_TEST_ORDERING_KEY = 'sp-ab-test-ordering';


// ── phase tracking ───────────────────────────────────────────────
export const stages = [
    'inactive',
    'waiting',
    'instructions1',
    'task1',
    'questionnaire1',
    'instructions2',
    'task2',
    'questionnaire2',
    'finish',
    'done'
] as const;

const interfaceSwitchIdx = stages.indexOf( 'instructions2' );

export type StudyPhases = typeof stages[number];

export const currentAbStage: Ref<StudyPhases> = ref( 'inactive' );

export const abTestInProgress = computed( () => !( currentAbStage.value === 'inactive' || currentAbStage.value === 'done'
    || currentAbStage.value === 'waiting' || currentAbStage.value === 'finish' ) );

const interfaceOrderReversed = ref( false );

export const enableABTest = ( ordering: number ) => {
    currentAbStage.value = 'waiting';
    interfaceOrderReversed.value = ordering !== 1;
    router.push( '/techtree' );
    localStorage.setItem( AB_TEST_ORDERING_KEY, String( interfaceOrderReversed.value ) );
};

export const startABTest = () => {
    currentAbStage.value = 'instructions1';
};

export const goToNextStage = () => {
    if ( currentAbStage.value === 'inactive' ) return;

    const idx = stages.indexOf( currentAbStage.value );

    if ( idx >= stages.length - 1 ) return;

    currentAbStage.value = stages[idx + 1];

    if ( currentAbStage.value === 'task1' || currentAbStage.value === 'task2' ) {
        logger.logTaskEvent( 'start', currentAbVariant.value, currentAbStage.value );
    }

    loadCorrectSubject();
};

const loadCorrectSubject = () => {
    const store = useStateStore();

    if ( currentAbStage.value === 'task1' ) {
        store.selectedSubject = store.subjects[0].id;
    } else if ( currentAbStage.value === 'task2' ) {
        store.selectedSubject = store.subjects[1].id;
    }
};

/** This is automatically set and is a readonly ComputedRef */
export const showTechTree = computed( () => {
    const idx = stages.indexOf( currentAbStage.value );

    if ( idx >= interfaceSwitchIdx ) {
        return !interfaceOrderReversed.value;
    } else {
        return interfaceOrderReversed.value;
    }
} );

export const currentAbVariant = computed<'tech-tree' | 'naive-list'>( () => {
    return showTechTree.value ? 'tech-tree' : 'naive-list';
} );

// Storing the current stage
watch( currentAbStage, val => {
    localStorage.setItem( AB_TEST_STAGE_KEY, val );
} );

export const loadExistingAbTestProgress = () => {
    const item = localStorage.getItem( AB_TEST_STAGE_KEY );

    if ( item != null && item !== '' ) {
        currentAbStage.value = item as StudyPhases;
    }

    interfaceOrderReversed.value = localStorage.getItem( AB_TEST_ORDERING_KEY ) === 'true';

    const store = useStateStore();

    store.setCallbackOnSubjectLoad( loadCorrectSubject );
};


export const clearABTest = () => {
    localStorage.removeItem( AB_TEST_STAGE_KEY );
    localStorage.removeItem( AB_TEST_ORDERING_KEY );
};


// ── Incorrect subject or chat ────────────────────────────────────
export const showIncorrectSubjectPopup = ref( false );

export const isWrongChatType = ref( false );
