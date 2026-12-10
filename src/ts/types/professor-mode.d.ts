import type {
    ModelAsset,
    ModelSettings
} from '@/ts/types/api';
import type {
    LlmMessage
} from '@/ts/types/ai';

export interface ProfessorPromptContext {
    'subtopicName': string;
    'chatName': string;
    'assetNames': string[];
    'assets'?: ModelAsset[];
    'settings': ModelSettings;
    'currentProgress': number;
    'checkpointActive': boolean;
}

export interface ParsedProfessorTurn {
    'reply': string;
    'summary': string;
    'isCheckpointPrompt': boolean;
    'checkpointPassed': boolean;
}

export interface ProfessorTurnResult extends ParsedProfessorTurn {
    'usedMock': boolean;
}

export type ProfessorLlmClient = (
    systemPrompt: string,
    messages: LlmMessage[]
) => Promise<string>;
