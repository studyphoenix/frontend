import type {
    ExistingTechTreeSubtopic,
    GeneratedTechTreeUpdate,
    NewTechTreeEdge,
    NewTechTreeSubtopic
} from '@/ts/types/techtree-generation';
import {
    ensureUniqueShortName,
    extractJsonPayload,
    isPrintableAscii,
    normalizeSubtopicName
} from './normalize.ts';

const MAX_NEW_SUBTOPICS = 6;
const MIN_NAME_LEN = 3;
const MAX_NAME_LEN = 22;

export interface ValidateTechTreeUpdateOptions {
    'truncateLongNames'?: boolean;
}

export const parseAndValidateTechTreeUpdate = (
    rawOutput: string,
    existingSubtopics: ExistingTechTreeSubtopic[],
    options: ValidateTechTreeUpdateOptions = {}
): GeneratedTechTreeUpdate => {
    let parsed: unknown;

    try {
        parsed = JSON.parse( extractJsonPayload( rawOutput ) );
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
    const takenNames = new Set( existingSubtopics.map( st => st.name.trim().toLowerCase() ) );
    const newSubtopics: NewTechTreeSubtopic[] = [];
    const newNodeIds = new Set<number>();

    for ( const rawNode of record.newSubtopics ) {
        if ( !rawNode || typeof rawNode !== 'object' ) {
            throw new Error( 'Each new subtopic must be an object.' );
        }

        const item = rawNode as Record<string, unknown>;
        const tempId = item.tempId;

        if ( typeof tempId !== 'number' || !Number.isInteger( tempId ) || tempId < 1 ) {
            throw new Error( 'Each new subtopic must have a positive integer tempId.' );
        }

        if ( newNodeIds.has( tempId ) ) {
            throw new Error( `Duplicate new subtopic tempId ${ tempId }.` );
        }

        let name = normalizeSubtopicName( typeof item.name === 'string' ? item.name : '' );

        if ( options.truncateLongNames && name.length > MAX_NAME_LEN ) {
            name = ensureUniqueShortName( name, takenNames, MAX_NAME_LEN );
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

        if ( takenNames.has( lowerName ) ) {
            throw new Error( `Subtopic "${ name }" duplicates an existing subtopic name.` );
        }

        newNodeIds.add( tempId );
        takenNames.add( lowerName );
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
                continue;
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
                continue;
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
