import {
    ref,
    watch
} from 'vue';

type SubtopicFormat = 'tech-tree' | 'naive-list';

export const AB_TEST_SUBJECT_1_NAME = '';

export const AB_TEST_SUBJECT_2_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = '';

export const studyPhase = ref( 0 );

export const activeFormat = ref<SubtopicFormat>( 'naive-list' );

const STUDY_PHASE_KEY = 'sp-study-phase';

export const loadPhase = () => {
    const phase = localStorage.getItem( STUDY_PHASE_KEY );

    if ( phase === '1' ) {
        studyPhase.value = 1;
        activeFormat.value = activeFormat.value === 'naive-list' ? 'tech-tree' : 'naive-list';
    } else if ( phase !== '0' ) {
        localStorage.setItem( STUDY_PHASE_KEY, '0' );
    }

    watch( studyPhase, () => {
        setTimeout( () => {
            localStorage.setItem( STUDY_PHASE_KEY, String( studyPhase.value ) );
        }, 500 );
    } );
};
