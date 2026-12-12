import type {
    TechTreePromptContext
} from '@/ts/types/techtree-generation';

export const TECHTREE_GENERATION_SYSTEM_PROMPT = `You are designing a structured prerequisite learning graph ("Tech Tree") for a university course in StudyPhoenix.

Given a subject name and optional syllabus or lecture materials, output a valid JSON object representing the subtopics and their prerequisite edges:

{
  "subject": "<Subject Name>",
  "subtopics": [
    { "id": 1, "name": "<Short Title>", "layer": 0 }
  ],
  "edges": [
    { "from": 1, "to": 2 }
  ]
}

STRICT GRAPH & UI CONSTRAINTS (MUST FOLLOW ALL):

1. Title length and character set (hard limit):
   - Every subtopic "name" MUST be 3 to 22 printable ASCII characters (plain English letters, digits, spaces and basic punctuation "&", "-", "'"; no accents, Greek symbols, emojis or em-dashes, e.g. use "Boruvka's Algorithm" instead of "Borůvka's Algorithm").
   - Aim for 10 to 18 characters so titles stay safely under 22 (e.g. "Prob. Amplification" instead of "Probability Amplification", "Matrices & Rank" instead of "Matrix Algebra & Rank").

2. Graph size and layout guidelines:
   - Aim for 6 to 11 subtopics total (minimum 4, maximum 14).
   - Organize across 3 to 5 vertical layers (layer 0 at the top through layer 3 or 4 at the bottom), ideally with at most 3 subtopics per layer.

3. Directed Acyclic Graph (DAG):
   - Edges represent prerequisite relationships ("from" must be studied before "to").
   - No cycles or self-loops are permitted. Every edge must go strictly downward to a higher layer.

4. Prerequisite edges across layers:
   - Prefer adjacent-layer connections (layer L -> layer L + 1) when natural, and allow direct prerequisite edges across layers (e.g. layer 0 -> layer 2) when a later topic genuinely builds on an earlier foundation.

5. Direct edges only (no transitive shortcuts):
   - Avoid adding an edge A -> C if C is already reachable from A through another path (A -> B -> C).

6. Planar left-to-right branch ordering:
   - Splits (1 -> 2 or 3) and merges (2 -> 1, such as diamond prerequisites) are encouraged so the tree captures real topic dependencies.
   - Order subtopics within each layer in the "subtopics" array from left to right consistently with their parents so edges between layers stay clean.

Return ONLY raw JSON matching the schema above with no extra prose before or after.`;

export const buildTechTreeUserPrompt = ( ctx: TechTreePromptContext ): string => {
    const sections: string[] = [ `Subject: ${ ctx.subjectName.trim() }` ];

    if ( ctx.assetNames && ctx.assetNames.length > 0 ) {
        sections.push( `Attached course materials:\n${ ctx.assetNames.map( name => `- ${ name }` ).join( '\n' ) }` );
    }

    if ( ctx.syllabusContext && ctx.syllabusContext.trim() ) {
        sections.push( `Syllabus or course notes:\n${ ctx.syllabusContext.trim() }` );
    }

    sections.push( 'Generate the prerequisite Tech Tree JSON now.' );

    return sections.join( '\n\n' );
};
