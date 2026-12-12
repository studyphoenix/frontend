import type {
    ModelAsset
} from '@/ts/types/api';

export interface FlashcardPromptContext {
    'subjectName'?: string;
    'topicName': string;
    'assetNames': string[];
    'assets'?: ModelAsset[];
    'existingNames'?: string[];
    'count'?: number;
}

export interface FlashcardEvaluationResult {
    'correct': boolean;
    'feedback': string;
}