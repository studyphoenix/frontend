import type {
    ControllerCreatedResponse,
    ModelSubtopic
} from '@/ts/types/api';
import type {
    ExistingTechTreeEdge,
    ExistingTechTreeSubtopic,
    GeneratedTechTreeUpdate
} from '@/ts/types/techtree-generation';
import {
    type Ref,
    computed
} from 'vue';
import logger from '@/ts/logger';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

export const useTechTreeUpdatePreview = (
    existingSubtopics: () => ModelSubtopic[],
    previewUpdate: Ref<GeneratedTechTreeUpdate | null>
) => {
    const existingGraphData = computed( () => {
        const subtopicMap = new Map<number, ExistingTechTreeSubtopic>();
        const edgeSet = new Set<string>();
        const edges: ExistingTechTreeEdge[] = [];

        const visit = ( item: ModelSubtopic ) => {
            if ( !subtopicMap.has( item.id ) ) {
                subtopicMap.set( item.id, {
                    'id': item.id,
                    'name': item.name,
                    'progress': item.progress
                } );
            }

            for ( const child of item.children ?? [] ) {
                const key = `${ item.id }->${ child.id }`;

                if ( !edgeSet.has( key ) ) {
                    edgeSet.add( key );
                    edges.push( {
                        'from': item.id,
                        'to': child.id
                    } );
                }

                visit( child );
            }
        };

        for ( const item of existingSubtopics() ) {
            visit( item );
        }

        return {
            'subtopics': Array.from( subtopicMap.values() ),
            edges
        };
    } );
    const previewAdditions = computed( () => {
        if ( !previewUpdate.value ) {
            return [];
        }

        const existingNameById = new Map( existingGraphData.value.subtopics.map( st => [
            st.id,
            st.name
        ] ) );
        const newNameByTempId = new Map( previewUpdate.value.newSubtopics.map( st => [
            st.tempId,
            st.name
        ] ) );
        const parentsByTempId = new Map<number, string[]>();

        for ( const edge of previewUpdate.value.newEdges ) {
            const parentName = edge.fromExistingId !== undefined
                ? existingNameById.get( edge.fromExistingId )
                : newNameByTempId.get( edge.fromNewTempId ?? -1 );

            if ( parentName ) {
                const existingParents = parentsByTempId.get( edge.toNewTempId );

                if ( existingParents ) {
                    existingParents.push( parentName );
                } else {
                    parentsByTempId.set( edge.toNewTempId, [ parentName ] );
                }
            }
        }

        return previewUpdate.value.newSubtopics.map( st => ( {
            'tempId': st.tempId,
            'name': st.name,
            'parents': parentsByTempId.get( st.tempId ) ?? []
        } ) );
    } );

    return {
        existingGraphData,
        previewAdditions
    };
};

export const useTechTreeUpdate = ( options: {
    'subtopics': Ref<ModelSubtopic[]>;
    'error': Ref<string | null>;
    'fetchTechTree': ( subjectId: number ) => Promise<void>;
} ) => {
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';

    const appendTechTreeBranches = async (
        subjectId: number,
        update: GeneratedTechTreeUpdate
    ): Promise<boolean> => {
        options.error.value = null;

        if ( update.newSubtopics.length === 0 ) {
            return true;
        }

        if ( isBackendless ) {
            const baseId = Date.now();
            const existingById = new Map<number, ModelSubtopic>();

            const cloneSubtopicTree = ( node: ModelSubtopic ): ModelSubtopic => {
                const seenClone = existingById.get( node.id );

                if ( seenClone ) {
                    return seenClone;
                }

                const cloned: ModelSubtopic = {
                    ...node,
                    'children': []
                };

                existingById.set( cloned.id, cloned );
                cloned.children = ( node.children ?? [] ).map( child => cloneSubtopicTree( child ) );

                return cloned;
            };

            const clonedRoots = options.subtopics.value.map( st => cloneSubtopicTree( st ) );
            const newByTempId = new Map<number, ModelSubtopic>();
            const createdNodes: ModelSubtopic[] = [];

            for ( const [
                idx,
                item
            ] of update.newSubtopics.entries() ) {
                const createdNode: ModelSubtopic = {
                    'id': baseId + idx,
                    'name': item.name,
                    'icon': 'mdi-sitemap',
                    'progress': 0,
                    'updatedAt': new Date().toISOString(),
                    'children': [],
                    'chats': [],
                    'assets': []
                };

                newByTempId.set( item.tempId, createdNode );
                createdNodes.push( createdNode );
            }

            for ( const edge of update.newEdges ) {
                const parentNode = edge.fromExistingId !== undefined
                    ? existingById.get( edge.fromExistingId )
                    : newByTempId.get( edge.fromNewTempId ?? -1 );
                const childNode = newByTempId.get( edge.toNewTempId );

                if ( parentNode && childNode ) {
                    if ( !parentNode.children ) {
                        parentNode.children = [];
                    }

                    if ( !parentNode.children.some( child => child.id === childNode.id ) ) {
                        parentNode.children.push( childNode );
                    }
                }
            }

            options.subtopics.value = [
                ...clonedRoots,
                ...createdNodes
            ];

            return true;
        }

        const tempIdToRealId = new Map<number, number>();

        let createdAny = false;

        try {
            for ( const item of update.newSubtopics ) {
                const createRes = await request.put(
                    '/subtopics/create',
                    JSON.stringify( {
                        'name': item.name,
                        'icon': 'mdi-sitemap',
                        'subject': subjectId,
                        'progress': 0
                    } )
                );

                if ( !createRes.ok ) {
                    throw new Error( `Failed to create subtopic "${ item.name }" (${ createRes.status })` );
                }

                const created = await createRes.json() as ControllerCreatedResponse;

                logger.logCreated( 'subtopic', created.id );

                tempIdToRealId.set( item.tempId, created.id );
                createdAny = true;
            }

            const edgesByParent = new Map<number, number[]>();

            for ( const edge of update.newEdges ) {
                const parentId = edge.fromExistingId !== undefined
                    ? edge.fromExistingId
                    : tempIdToRealId.get( edge.fromNewTempId ?? -1 );
                const childId = tempIdToRealId.get( edge.toNewTempId );

                if ( parentId !== undefined && childId !== undefined ) {
                    const existingChildren = edgesByParent.get( parentId );

                    if ( existingChildren ) {
                        if ( !existingChildren.includes( childId ) ) {
                            existingChildren.push( childId );
                        }
                    } else {
                        edgesByParent.set( parentId, [ childId ] );
                    }
                }
            }

            for ( const [
                parentId,
                childIds
            ] of edgesByParent.entries() ) {
                const assocRes = await request.patch(
                    `/subtopics/associate/subtopics/${ parentId }`,
                    JSON.stringify( childIds )
                );

                if ( !assocRes.ok ) {
                    throw new Error( `Failed to link new subtopic branch (${ assocRes.status })` );
                }
            }

            await options.fetchTechTree( subjectId );

            return true;
        } catch ( err ) {
            options.error.value = err instanceof Error ? err.message : 'Failed to append new tech tree branches';

            if ( createdAny ) {
                await options.fetchTechTree( subjectId );
            }

            return false;
        }
    };

    return {
        appendTechTreeBranches
    };
};
