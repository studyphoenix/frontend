export interface GeneratedSubtopic {
    'id': number;
    'name': string;
    'layer': number;
}

export interface GeneratedEdge {
    'from': number;
    'to': number;
}

export interface GeneratedTechTree {
    'subject': string;
    'subtopics': GeneratedSubtopic[];
    'edges': GeneratedEdge[];
}

export interface BulkCreateSubtopicItem {
    'tempId': number;
    'name': string;
    'icon': string;
}

export interface BulkCreateEdge {
    'from': number;
    'to': number;
}

export interface BulkCreateTechTreeRequest {
    'subjectId': number;
    'subtopics': BulkCreateSubtopicItem[];
    'edges': BulkCreateEdge[];
}

export interface TechTreePromptContext {
    'subjectName': string;
    'syllabusContext'?: string;
    'assetNames'?: string[];
}

export type TechTreeLlmClient = ( systemPrompt: string, userPrompt: string ) => Promise<string>;

export interface ExistingTechTreeSubtopic {
    'id': number;
    'name': string;
    'progress'?: number;
}

export interface ExistingTechTreeEdge {
    'from': number;
    'to': number;
}

export interface TechTreeUpdateContext {
    'subjectName': string;
    'existingSubtopics': ExistingTechTreeSubtopic[];
    'existingEdges': ExistingTechTreeEdge[];
    'assetNames': string[];
    'newAssetNames'?: string[];
    'syllabusContext'?: string;
}

export interface NewTechTreeSubtopic {
    'tempId': number;
    'name': string;
}

export interface NewTechTreeEdge {
    'fromExistingId'?: number;
    'fromNewTempId'?: number;
    'toNewTempId': number;
}

export interface GeneratedTechTreeUpdate {
    'newSubtopics': NewTechTreeSubtopic[];
    'newEdges': NewTechTreeEdge[];
}

export type TechTreeUpdateLlmClient = ( systemPrompt: string, userPrompt: string ) => Promise<string>;
