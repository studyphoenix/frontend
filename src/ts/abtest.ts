import {
    ref,
    watch
} from 'vue';

type SubtopicFormat = 'tech-tree' | 'naive-list';

export const AB_TEST_SUBJECT_1_NAME = '';

export const AB_TEST_SUBJECT_2_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = '';

export const AB_TEST_1_CORRECT: string[] = [];

export const AB_TEST_2_CORRECT: string[] = [];

export const studyPhase = ref( 0 );

export const activeFormat = ref<SubtopicFormat>( 'naive-list' );

export const AB_TEST_ENABLED = import.meta.env.VITE_ENABLE_AB_TEST === 'true';

// FIXME: this needs to be set to false when the test completes so the user can explore properly
export const abTestInProgress = ref( AB_TEST_ENABLED );

const STUDY_PHASE_KEY = 'sp-study-phase';

export const loadPhase = () => {
    const phase = localStorage.getItem( STUDY_PHASE_KEY );

    if ( phase === '1' ) {
        studyPhase.value = 1;
        activeFormat.value = activeFormat.value === 'naive-list' ? 'tech-tree' : 'naive-list';
    } else if ( phase === '2' ) {
        abTestInProgress.value = false;
    } else if ( phase !== '0' ) {
        localStorage.setItem( STUDY_PHASE_KEY, '0' );
    }

    watch( studyPhase, () => {
        setTimeout( () => {
            localStorage.setItem( STUDY_PHASE_KEY, String( studyPhase.value ) );
        }, 500 );
    } );
};
