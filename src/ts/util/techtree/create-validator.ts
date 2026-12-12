import type {
    BulkCreateEdge,
    BulkCreateSubtopicItem,
    BulkCreateTechTreeRequest,
    GeneratedEdge,
    GeneratedSubtopic,
    GeneratedTechTree
} from '@/ts/types/techtree-generation';
import {
    ensureUniqueShortName,
    extractJsonPayload,
    isPrintableAscii,
    normalizeSubtopicName
} from './normalize.ts';

const MIN_SUBTOPICS = 4;
const MAX_SUBTOPICS = 14;
const MIN_NAME_LEN = 3;
const MAX_NAME_LEN = 22;

export interface ValidateTechTreeOptions {
    'truncateLongNames'?: boolean;
}

export const stripJsonFences = extractJsonPayload;

const isReachableFromOtherChild = (
    parentId: number,
    targetId: number,
    childrenMap: Map<number, number[]>
): boolean => {
    const directChildren = childrenMap.get( parentId ) ?? [];
    const visited = new Set<number>( [ parentId ] );
    const queue: number[] = [];

    for ( const siblingId of directChildren ) {
        if ( siblingId !== targetId && !visited.has( siblingId ) ) {
            visited.add( siblingId );
            queue.push( siblingId );
        }
    }

    let head = 0;

    while ( head < queue.length ) {
        const currentId = queue[head++];

        for ( const nextId of childrenMap.get( currentId ) ?? [] ) {
            if ( nextId === targetId ) {
                return true;
            }

            if ( !visited.has( nextId ) ) {
                visited.add( nextId );
                queue.push( nextId );
            }
        }
    }

    return false;
};

const assertAcyclic = (
    nodeIds: Iterable<number>,
    nodeCount: number,
    edges: GeneratedEdge[]
) => {
    const childrenMap = new Map<number, number[]>();
    const inDegree = new Map<number, number>();

    for ( const id of nodeIds ) {
        inDegree.set( id, 0 );
    }

    for ( const edge of edges ) {
        const children = childrenMap.get( edge.from );

        if ( children ) {
            children.push( edge.to );
        } else {
            childrenMap.set( edge.from, [ edge.to ] );
        }

        inDegree.set( edge.to, ( inDegree.get( edge.to ) ?? 0 ) + 1 );
    }

    const queue: number[] = [];

    inDegree.forEach( ( deg, id ) => {
        if ( deg === 0 ) {
            queue.push( id );
        }
    } );

    let visitedCount = 0;
    let head = 0;

    while ( head < queue.length ) {
        const current = queue[head++];

        visitedCount++;

        for ( const next of childrenMap.get( current ) ?? [] ) {
            const remaining = ( inDegree.get( next ) ?? 1 ) - 1;

            inDegree.set( next, remaining );

            if ( remaining === 0 ) {
                queue.push( next );
            }
        }
    }

    if ( visitedCount !== nodeCount ) {
        throw new Error( 'Tech tree edges cannot contain cycles.' );
    }
};

const computeTopologicalLayers = (
    nodeIds: Iterable<number>,
    edges: GeneratedEdge[]
): Map<number, number> => {
    const childrenMap = new Map<number, number[]>();
    const inDegree = new Map<number, number>();
    const depth = new Map<number, number>();

    for ( const id of nodeIds ) {
        inDegree.set( id, 0 );
        depth.set( id, 0 );
    }

    for ( const edge of edges ) {
        const children = childrenMap.get( edge.from );

        if ( children ) {
            children.push( edge.to );
        } else {
            childrenMap.set( edge.from, [ edge.to ] );
        }

        inDegree.set( edge.to, ( inDegree.get( edge.to ) ?? 0 ) + 1 );
    }

    const queue: number[] = [];

    inDegree.forEach( ( deg, id ) => {
        if ( deg === 0 ) {
            queue.push( id );
        }
    } );

    let head = 0;

    while ( head < queue.length ) {
        const current = queue[head++];
        const currentDepth = depth.get( current ) ?? 0;

        for ( const next of childrenMap.get( current ) ?? [] ) {
            depth.set( next, Math.max( depth.get( next ) ?? 0, currentDepth + 1 ) );
            const remaining = ( inDegree.get( next ) ?? 1 ) - 1;

            inDegree.set( next, remaining );

            if ( remaining === 0 ) {
                queue.push( next );
            }
        }
    }

    return depth;
};

export const parseAndValidateTechTree = (
    rawOutput: string,
    options: ValidateTechTreeOptions = {}
): GeneratedTechTree => {
    let parsed: unknown;

    try {
        parsed = JSON.parse( extractJsonPayload( rawOutput ) );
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
    const seenNames = new Set<string>();

    for ( const rawNode of record.subtopics ) {
        if ( !rawNode || typeof rawNode !== 'object' ) {
            throw new Error( 'Each subtopic must be an object.' );
        }

        const item = rawNode as Record<string, unknown>;
        const id = item.id;

        if ( typeof id !== 'number' || !Number.isInteger( id ) || id < 0 ) {
            throw new Error( 'Each subtopic must have a non-negative integer id.' );
        }

        if ( nodeById.has( id ) ) {
            throw new Error( `Duplicate subtopic id ${ id }.` );
        }

        let name = normalizeSubtopicName( typeof item.name === 'string' ? item.name : '' );

        if ( options.truncateLongNames && name.length > MAX_NAME_LEN ) {
            name = ensureUniqueShortName( name, seenNames, MAX_NAME_LEN );
        }

        if ( name.length < MIN_NAME_LEN || name.length > MAX_NAME_LEN ) {
            throw new Error(
                `Subtopic "${ name }" is ${ name.length } characters (must be ${ MIN_NAME_LEN } to ${ MAX_NAME_LEN } characters).`
            );
        }

        if ( !isPrintableAscii( name ) ) {
            throw new Error( `Subtopic "${ name }" must contain only printable ASCII characters.` );
        }

        const lowerName = name.toLowerCase();

        if ( seenNames.has( lowerName ) ) {
            throw new Error( `Duplicate subtopic name "${ name }".` );
        }

        seenNames.add( lowerName );
        const node: GeneratedSubtopic = {
            id,
            name,
            'layer': 0
        };

        subtopics.push( node );
        nodeById.set( id, node );
    }

    const dedupedEdges: GeneratedEdge[] = [];
    const seenEdges = new Set<string>();
    const rawChildrenMap = new Map<number, number[]>();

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

        if ( !nodeById.has( from ) || !nodeById.has( to ) ) {
            throw new Error( `Edge references unknown subtopic id (${ from } -> ${ to }).` );
        }

        if ( from === to ) {
            throw new Error( `Self-loop edge on subtopic ${ from } is not allowed.` );
        }

        const edgeKey = `${ from }->${ to }`;

        if ( seenEdges.has( edgeKey ) ) {
            continue;
        }

        seenEdges.add( edgeKey );
        dedupedEdges.push( {
            from,
            to
        } );
        const children = rawChildrenMap.get( from );

        if ( children ) {
            children.push( to );
        } else {
            rawChildrenMap.set( from, [ to ] );
        }
    }

    assertAcyclic( nodeById.keys(), subtopics.length, dedupedEdges );

    const edges = dedupedEdges.filter(
        edge => !isReachableFromOtherChild( edge.from, edge.to, rawChildrenMap )
    );
    const computedLayers = computeTopologicalLayers( nodeById.keys(), edges );

    for ( const node of subtopics ) {
        node.layer = computedLayers.get( node.id ) ?? 0;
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
