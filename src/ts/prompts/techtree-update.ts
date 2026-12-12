import type {
    TechTreeUpdateContext
} from '@/ts/types/techtree-generation';

export const TECHTREE_UPDATE_SYSTEM_PROMPT = `You are extending an existing prerequisite learning graph ("Tech Tree") for a university course in StudyPhoenix after new subject-level course materials were uploaded.

Output ONLY valid JSON matching this schema:

{
  "newSubtopics": [
    { "tempId": 1, "name": "<Short Title>" }
  ],
  "newEdges": [
    { "fromExistingId": 12, "toNewTempId": 1 },
    { "fromNewTempId": 1, "toNewTempId": 2 }
  ]
}

STRICT APPEND-ONLY RULES (MUST FOLLOW ALL):

1. Preserve existing progress and structure:
   - NEVER rename, modify or remove any existing subtopic.
   - NEVER add edges targeting an existing subtopic. Every edge MUST point to "toNewTempId".

2. New subtopic constraints:
   - Return between 0 and 6 new subtopics.
   - Each "tempId" must be a unique positive integer (1, 2, ...).
   - Aim for 10 to 18 printable ASCII characters per "name" (hard limit 3 to 22; plain English letters, digits, spaces and basic punctuation; no accents, Greek symbols, emojis or em-dashes) and do not duplicate any existing subtopic name.
   - If the existing subtopics already cover all attached materials, return { "newSubtopics": [], "newEdges": [] }.

3. Edge constraints:
   - Every edge MUST specify "toNewTempId" plus EITHER "fromExistingId" (an existing subtopic id) OR "fromNewTempId" (a new tempId), never both and never neither.
   - Every new subtopic must attach to the existing tree (directly via "fromExistingId" or through a chain of "fromNewTempId" edges).
   - No cycles or duplicate edges are permitted.

Return ONLY raw JSON matching the schema above with no extra prose before or after.`;

export const buildTechTreeUpdateUserPrompt = ( ctx: TechTreeUpdateContext ): string => {
    const sections: string[] = [ `Subject: ${ ctx.subjectName.trim() }` ];
    const existingLines = ctx.existingSubtopics.map( st => `- ${ st.id }: ${ st.name }` );

    sections.push( `Existing subtopics (preserve unchanged):\n${ existingLines.join( '\n' ) }` );

    if ( ctx.existingEdges.length > 0 ) {
        const edgeLines = ctx.existingEdges.map( edge => `- ${ edge.from } -> ${ edge.to }` );

        sections.push( `Existing prerequisite edges:\n${ edgeLines.join( '\n' ) }` );
    }

    if ( ctx.newAssetNames && ctx.newAssetNames.length > 0 ) {
        sections.push( `Newly added subject materials:\n${ ctx.newAssetNames.map( name => `- ${ name }` ).join( '\n' ) }` );
    }

    if ( ctx.assetNames.length > 0 ) {
        sections.push( `All attached subject materials:\n${ ctx.assetNames.map( name => `- ${ name }` ).join( '\n' ) }` );
    }

    if ( ctx.syllabusContext && ctx.syllabusContext.trim() ) {
        sections.push( `Additional syllabus or topic notes:\n${ ctx.syllabusContext.trim() }` );
    }

    sections.push( 'Propose only new branch subtopics and edges to append (or empty arrays if none are needed).' );

    return sections.join( '\n\n' );
};
