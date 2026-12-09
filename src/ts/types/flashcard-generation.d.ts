export interface FlashcardPromptContext {
    'topicName': string;
    'assetNames': string[];
    'existingNames'?: string[];
    'count'?: number;
}

export interface FlashcardEvaluationResult {
    'correct': boolean;
    'feedback': string;
}