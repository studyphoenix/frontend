import {
    ref
} from 'vue';

type SubtopicFormat = 'tech-tree' | 'naive-list';

export const AB_TEST_SUBJECT_1_NAME = '';

export const AB_TEST_SUBJECT_2_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_1_NAME = '';

export const AB_TEST_TARGET_SUBTOPIC_2_NAME = '';

export const studyPhase = ref( 0 );

export const activeFormat = ref<SubtopicFormat>( 'naive-list' );
