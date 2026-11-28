import type {
    BulkCreateEdge,
    BulkCreateSubtopicItem,
    BulkCreateTechTreeRequest,
    ExistingTechTreeSubtopic,
    GeneratedEdge,
    GeneratedSubtopic,
    GeneratedTechTree,
    GeneratedTechTreeUpdate,
    NewTechTreeEdge,
    NewTechTreeSubtopic
} from '@/ts/types/techtree-generation';

const MIN_SUBTOPICS = 6;
const MAX_SUBTOPICS = 11;
const MAX_NEW_SUBTOPICS = 6;
const MIN_LAYERS = 3;
const MAX_LAYERS = 5;
const MAX_PER_LAYER = 3;
const MIN_NAME_LEN = 3;
const MAX_NAME_LEN = 22;

export const stripJsonFences = ( raw: string ): string => {
    const trimmed = raw.trim();
    const fenceMatch = trimmed.match( /^```(?:json)?\s*([\s\S]*?)\s*```$/i );

    if ( fenceMatch ) {
        return fenceMatch[1].trim();
    }

    return trimmed;
};

const isPrintableAscii = ( text: string ): boolean => ( /^[\x20-\x7E]+$/ ).test( text );

export const parseAndValidateTechTree = ( rawOutput: string ): GeneratedTechTree => {
    let parsed: unknown;

    try {
        parsed = JSON.parse( stripJsonFences( rawOutput ) );
    } catch {
        throw new Error( 'AI output is not valid JSON.' );
    }

    if ( !parsed || typeof parsed !== 'object' ) {
        throw new Error( 'AI output must be a JSON object.' );
    }

    const record = parsed as Record<string, unknown>;

    if ( !Array.isArray( record.subtopics ) || !Array.isArray( record.edges ) ) {
        throw new Error( 'AI output must include "subtopics" and "edges" arrays.' );
    }

    if ( record.subtopics.length < MIN_SUBTOPICS || record.subtopics.length > MAX_SUBTOPICS ) {
        throw new Error( `Expected ${ MIN_SUBTOPICS } to ${ MAX_SUBTOPICS } subtopics, got ${ record.subtopics.length }.` );
    }

    const subtopics: GeneratedSubtopic[] = [];
    const nodeById = new Map<number, GeneratedSubtopic>();
    const layerCounts = new Map<number, number>();

    for ( const rawNode of record.subtopics ) {
        if ( !rawNode || typeof rawNode !== 'object' ) {
            throw new Error( 'Each subtopic must be an object.' );
        }

        const item = rawNode as Record<string, unknown>;
        const id = item.id;
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const layer = item.layer;

        if ( typeof id !== 'number' || !Number.isInteger( id ) || id < 0 ) {
            throw new Error( 'Each subtopic must have a non-negative integer id.' );
        }

        if ( nodeById.has( id ) ) {
            throw new Error( `Duplicate subtopic id ${ id }.` );
        }

        if ( name.length < MIN_NAME_LEN || name.length > MAX_NAME_LEN ) {
            throw new Error( `Subtopic "${ name }" must be ${ MIN_NAME_LEN } to ${ MAX_NAME_LEN } characters.` );
        }

        if ( !isPrintableAscii( name ) ) {
            throw new Error( `Subtopic "${ name }" must contain only printable ASCII characters.` );
        }

        if ( typeof layer !== 'number' || !Number.isInteger( layer ) || layer < 0 || layer >= MAX_LAYERS ) {
            throw new Error( `Subtopic "${ name }" has invalid layer ${ String( layer ) }.` );
        }

        const node: GeneratedSubtopic = {
            id,
            name,
            layer
        };

        subtopics.push( node );
        nodeById.set( id, node );

        const nextCount = ( layerCounts.get( layer ) ?? 0 ) + 1;

        if ( nextCount > MAX_PER_LAYER ) {
            throw new Error( `Layer ${ layer } exceeds maximum of ${ MAX_PER_LAYER } subtopics.` );
        }

        layerCounts.set( layer, nextCount );
    }

    if ( layerCounts.size < MIN_LAYERS || layerCounts.size > MAX_LAYERS ) {
        throw new Error( `Expected ${ MIN_LAYERS } to ${ MAX_LAYERS } layers, got ${ layerCounts.size }.` );
    }

    const sortedLayers = Array.from( layerCounts.keys() ).sort( ( a, b ) => a - b );

    for ( let i = 0; i < sortedLayers.length; i++ ) {
        if ( sortedLayers[i] !== i ) {
            throw new Error( `Layers must be contiguous starting at 0 (missing layer ${ i }).` );
        }
    }

    const edges: GeneratedEdge[] = [];
    const seenEdges = new Set<string>();

    for ( const rawEdge of record.edges ) {
        if ( !rawEdge || typeof rawEdge !== 'object' ) {
            throw new Error( 'Each edge must be an object.' );
        }

        const item = rawEdge as Record<string, unknown>;
        const from = item.from;
        const to = item.to;

        if ( typeof from !== 'number' || typeof to !== 'number' ) {
            throw new Error( 'Each edge must specify numeric "from" and "to" ids.' );
        }

        const fromNode = nodeById.get( from );
        const toNode = nodeById.get( to );

        if ( !fromNode || !toNode ) {
            throw new Error( `Edge references unknown subtopic id (${ from } -> ${ to }).` );
        }

        if ( from === to ) {
            throw new Error( `Self-loop edge on subtopic ${ from } is not allowed.` );
        }

        if ( toNode.layer <= fromNode.layer ) {
            throw new Error( `Edge ${ from } -> ${ to } must go strictly downward to avoid cycles.` );
        }

        if ( toNode.layer !== fromNode.layer + 1 ) {
            throw new Error( `Edge ${ from } -> ${ to } skips layers (${ fromNode.layer } -> ${ toNode.layer }).` );
        }

        const edgeKey = `${ from }->${ to }`;

        if ( seenEdges.has( edgeKey ) ) {
            throw new Error( `Duplicate edge ${ edgeKey }.` );
        }

        seenEdges.add( edgeKey );
        edges.push( {
            from,
            to
        } );
    }

    return {
        'subject': typeof record.subject === 'string' && record.subject.trim()
            ? record.subject.trim()
            : 'Generated Subject',
        subtopics,
        edges
    };
};

export const toBulkCreatePayload = (
    subjectId: number,
    tree: GeneratedTechTree
): BulkCreateTechTreeRequest => {
    const idMap = new Map<number, number>();
    const subtopics: BulkCreateSubtopicItem[] = tree.subtopics.map( ( st, idx ) => {
        const tempId = idx + 1;

        idMap.set( st.id, tempId );

        return {
            tempId,
            'name': st.name,
            'icon': 'mdi-sitemap'
        };
    } );
    const edges: BulkCreateEdge[] = tree.edges.map( edge => ( {
        'from': idMap.get( edge.from )!,
        'to': idMap.get( edge.to )!
    } ) );

    return {
        subjectId,
        subtopics,
        edges
    };
};

export const parseAndValidateTechTreeUpdate = (
    rawOutput: string,
    existingSubtopics: ExistingTechTreeSubtopic[]
): GeneratedTechTreeUpdate => {
    let parsed: unknown;

    try {
        parsed = JSON.parse( stripJsonFences( rawOutput ) );
    } catch {
        throw new Error( 'AI update output is not valid JSON.' );
    }

    if ( !parsed || typeof parsed !== 'object' ) {
        throw new Error( 'AI update output must be a JSON object.' );
    }

    const record = parsed as Record<string, unknown>;

    if ( !Array.isArray( record.newSubtopics ) || !Array.isArray( record.newEdges ) ) {
        throw new Error( 'AI update output must include "newSubtopics" and "newEdges" arrays.' );
    }

    if ( record.newSubtopics.length > MAX_NEW_SUBTOPICS ) {
        throw new Error( `Expected at most ${ MAX_NEW_SUBTOPICS } new subtopics, got ${ record.newSubtopics.length }.` );
    }

    if ( record.newSubtopics.length === 0 ) {
        if ( record.newEdges.length > 0 ) {
            throw new Error( 'Edges cannot be added when no new subtopics are proposed.' );
        }

        return {
            'newSubtopics': [],
            'newEdges': []
        };
    }

    const existingIds = new Set( existingSubtopics.map( st => st.id ) );
    const existingNames = new Set( existingSubtopics.map( st => st.name.trim().toLowerCase() ) );
    const newSubtopics: NewTechTreeSubtopic[] = [];
    const newNodeIds = new Set<number>();
    const newNames = new Set<string>();

    for ( const rawNode of record.newSubtopics ) {
        if ( !rawNode || typeof rawNode !== 'object' ) {
            throw new Error( 'Each new subtopic must be an object.' );
        }

        const item = rawNode as Record<string, unknown>;
        const tempId = item.tempId;
        const name = typeof item.name === 'string' ? item.name.trim() : '';

        if ( typeof tempId !== 'number' || !Number.isInteger( tempId ) || tempId < 1 ) {
            throw new Error( 'Each new subtopic must have a positive integer tempId.' );
        }

        if ( newNodeIds.has( tempId ) ) {
            throw new Error( `Duplicate new subtopic tempId ${ tempId }.` );
        }

        if ( name.length < MIN_NAME_LEN || name.length > MAX_NAME_LEN ) {
            throw new Error( `Subtopic "${ name }" must be ${ MIN_NAME_LEN } to ${ MAX_NAME_LEN } characters.` );
        }

        if ( !isPrintableAscii( name ) ) {
            throw new Error( `Subtopic "${ name }" must contain only printable ASCII characters.` );
        }

        const lowerName = name.toLowerCase();

        if ( existingNames.has( lowerName ) || newNames.has( lowerName ) ) {
            throw new Error( `Subtopic "${ name }" duplicates an existing subtopic name.` );
        }

        newNodeIds.add( tempId );
        newNames.add( lowerName );
        newSubtopics.push( {
            tempId,
            name
        } );
    }

    const newEdges: NewTechTreeEdge[] = [];
    const seenEdges = new Set<string>();
    const newChildrenMap = new Map<number, number[]>();
    const newInDegree = new Map<number, number>();
    const attachedRoots: number[] = [];

    for ( const id of newNodeIds ) {
        newInDegree.set( id, 0 );
    }

    for ( const rawEdge of record.newEdges ) {
        if ( !rawEdge || typeof rawEdge !== 'object' ) {
            throw new Error( 'Each edge must be an object.' );
        }

        const item = rawEdge as Record<string, unknown>;

        if ( 'toExistingId' in item && item.toExistingId !== undefined ) {
            throw new Error( 'Edges cannot target existing subtopics.' );
        }

        const toNewTempId = item.toNewTempId;

        if ( typeof toNewTempId !== 'number' || !newNodeIds.has( toNewTempId ) ) {
            throw new Error( 'Each edge must specify a valid toNewTempId.' );
        }

        const hasExistingSource = item.fromExistingId !== undefined && item.fromExistingId !== null;
        const hasNewSource = item.fromNewTempId !== undefined && item.fromNewTempId !== null;

        if ( hasExistingSource === hasNewSource ) {
            throw new Error( 'Each edge must specify exactly one of fromExistingId or fromNewTempId.' );
        }

        if ( hasExistingSource ) {
            const fromExistingId = item.fromExistingId;

            if ( typeof fromExistingId !== 'number' || !existingIds.has( fromExistingId ) ) {
                throw new Error( `Edge references unknown existing subtopic id ${ String( fromExistingId ) }.` );
            }

            const key = `E:${ fromExistingId }->N:${ toNewTempId }`;

            if ( seenEdges.has( key ) ) {
                throw new Error( `Duplicate edge ${ key }.` );
            }

            seenEdges.add( key );
            attachedRoots.push( toNewTempId );
            newEdges.push( {
                fromExistingId,
                toNewTempId
            } );
        } else {
            const fromNewTempId = item.fromNewTempId;

            if ( typeof fromNewTempId !== 'number' || !newNodeIds.has( fromNewTempId ) ) {
                throw new Error( `Edge references unknown new tempId ${ String( fromNewTempId ) }.` );
            }

            if ( fromNewTempId === toNewTempId ) {
                throw new Error( `Self-loop edge on new subtopic ${ fromNewTempId } is not allowed.` );
            }

            const key = `N:${ fromNewTempId }->N:${ toNewTempId }`;

            if ( seenEdges.has( key ) ) {
                throw new Error( `Duplicate edge ${ key }.` );
            }

            seenEdges.add( key );
            const existingChildren = newChildrenMap.get( fromNewTempId );

            if ( existingChildren ) {
                existingChildren.push( toNewTempId );
            } else {
                newChildrenMap.set( fromNewTempId, [ toNewTempId ] );
            }

            newInDegree.set( toNewTempId, ( newInDegree.get( toNewTempId ) ?? 0 ) + 1 );
            newEdges.push( {
                fromNewTempId,
                toNewTempId
            } );
        }
    }

    const topoQueue: number[] = [];

    newInDegree.forEach( ( deg, id ) => {
        if ( deg === 0 ) {
            topoQueue.push( id );
        }
    } );

    let visitedCount = 0;
    let head = 0;

    while ( head < topoQueue.length ) {
        const current = topoQueue[head++];

        visitedCount++;

        for ( const next of newChildrenMap.get( current ) ?? [] ) {
            const remaining = ( newInDegree.get( next ) ?? 1 ) - 1;

            newInDegree.set( next, remaining );

            if ( remaining === 0 ) {
                topoQueue.push( next );
            }
        }
    }

    if ( visitedCount !== newNodeIds.size ) {
        throw new Error( 'New branch edges cannot contain cycles.' );
    }

    if ( existingSubtopics.length > 0 ) {
        const reachable = new Set<number>( attachedRoots );
        const bfsQueue = [ ...reachable ];

        let bfsHead = 0;

        while ( bfsHead < bfsQueue.length ) {
            const current = bfsQueue[bfsHead++];

            for ( const next of newChildrenMap.get( current ) ?? [] ) {
                if ( !reachable.has( next ) ) {
                    reachable.add( next );
                    bfsQueue.push( next );
                }
            }
        }

        if ( reachable.size !== newNodeIds.size ) {
            throw new Error( 'Every new subtopic must attach to the existing tech tree.' );
        }
    }

    return {
        newSubtopics,
        newEdges
    };
};
