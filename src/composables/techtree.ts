import type {
    ControllerCreatedResponse,
    ModelChat,
    ModelSubtopic
} from '@/ts/types/api';
import type {
    GeneratedTechTree,
    GeneratedTechTreeUpdate
} from '@/ts/types/techtree-generation';
import {
    assetsList
} from './asset-manager';
import {
    createSampleSubtopics
} from './techtree-sample';
import {
    ref
} from 'vue';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';
import {
    toBulkCreatePayload
} from '@/ts/util/techtree-validator';

const toAsciiName = ( raw: string, fallback: string ): string => {
    const cleaned = raw.replace( /[^\x20-\x7E]/g, '' ).trim();

    if ( cleaned.length < 3 ) {
        return fallback;
    }

    return cleaned.slice( 0, 100 );
};

export const useTechTree = () => {
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const subtopics = ref<ModelSubtopic[]>( [] );
    const activeSubtopic = ref<ModelSubtopic | null>( null );
    const loading = ref( false );
    const error = ref<string | null>( null );
    const subtopicLoading = ref( false );
    const subtopicError = ref<string | null>( null );

    const fetchTechTree = async ( subjectId: number ) => {
        if ( isBackendless ) {
            subtopics.value = createSampleSubtopics();

            return;
        }

        loading.value = true;
        error.value = null;

        try {
            const response = await request.get( `/subjects/techtree/get/${ subjectId }` );
            const data = await response.json();

            subtopics.value = Array.isArray( data ) ? data : [];
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to load tech tree';
            subtopics.value = [];
        } finally {
            loading.value = false;
        }
    };

    const createSubtopic = async ( subjectId: number, name: string ): Promise<ModelSubtopic | null> => {
        const cleanName = name.replace( /[^\x20-\x7E]/g, '' ).trim()
            .slice( 0, 22 );

        if ( cleanName.length < 3 ) {
            error.value = 'Subtopic name must be at least 3 ASCII characters.';

            return null;
        }

        error.value = null;

        if ( isBackendless ) {
            const mockSubtopic: ModelSubtopic = {
                'id': Date.now(),
                'name': cleanName,
                'icon': 'mdi-sitemap',
                'progress': 0,
                'updatedAt': new Date().toISOString()
            };

            subtopics.value = [
                ...subtopics.value,
                mockSubtopic
            ];

            return mockSubtopic;
        }

        try {
            const createRes = await request.put(
                '/subtopics/create',
                JSON.stringify( {
                    'name': cleanName,
                    'icon': 'mdi-sitemap',
                    'subject': subjectId,
                    'progress': 0
                } )
            );

            if ( !createRes.ok ) {
                throw new Error( `Failed to create subtopic (${ createRes.status })` );
            }

            const created = await createRes.json() as ControllerCreatedResponse;

            await fetchTechTree( subjectId );

            return subtopics.value.find( st => st.id === created.id ) ?? null;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to create subtopic';

            return null;
        }
    };

    const fetchSubtopicDetails = async ( subtopicId: number, fallbackSubtopic?: ModelSubtopic | null ) => {
        subtopicError.value = null;

        if ( isBackendless ) {
            const found = ( activeSubtopic.value?.id === subtopicId ? activeSubtopic.value : null )
                ?? subtopics.value.find( st => st.id === subtopicId )
                ?? fallbackSubtopic
                ?? null;

            activeSubtopic.value = found
                ? {
                    ...found,
                    'chats': found.chats ?? [],
                    'assets': found.assets ?? []
                }
                : null;

            return;
        }

        subtopicLoading.value = true;

        try {
            const response = await request.get( `/subtopics/get/${ subtopicId }` );

            if ( !response.ok ) {
                throw new Error( `Failed to load subtopic (${ response.status })` );
            }

            const data = await response.json() as ModelSubtopic;

            activeSubtopic.value = {
                ...data,
                'chats': Array.isArray( data.chats ) ? data.chats : [],
                'assets': Array.isArray( data.assets ) ? data.assets : []
            };
        } catch ( err ) {
            subtopicError.value = err instanceof Error ? err.message : 'Failed to load subtopic details';
        } finally {
            subtopicLoading.value = false;
        }
    };

    const createAndAttachChat = async ( subtopicId: number, name: string, mode: 1 | 2 | 3 ): Promise<ModelChat | null> => {
        const cleanName = toAsciiName( name, 'Study Session' );

        if ( isBackendless ) {
            const mockChat: ModelChat = {
                'id': Date.now(),
                'mode': mode,
                'name': cleanName,
                'updatedAt': new Date().toISOString(),
                'chatMessages': []
            };

            if ( activeSubtopic.value && activeSubtopic.value.id === subtopicId ) {
                activeSubtopic.value.chats = [
                    ...activeSubtopic.value.chats ?? [],
                    mockChat
                ];
            }

            return mockChat;
        }

        subtopicError.value = null;

        try {
            const createRes = await request.put(
                '/chats/create',
                JSON.stringify( {
                    'name': cleanName,
                    'mode': mode
                } )
            );

            if ( !createRes.ok ) {
                throw new Error( `Failed to create chat (${ createRes.status })` );
            }

            const created = await createRes.json() as ControllerCreatedResponse;
            const assocRes = await request.patch(
                `/subtopics/associate/chats/${ subtopicId }`,
                JSON.stringify( [ created.id ] )
            );

            if ( !assocRes.ok ) {
                throw new Error( `Failed to attach chat (${ assocRes.status })` );
            }

            await fetchSubtopicDetails( subtopicId );

            return activeSubtopic.value?.chats?.find( c => c.id === created.id ) ?? null;
        } catch ( err ) {
            subtopicError.value = err instanceof Error ? err.message : 'Failed to create chat';

            return null;
        }
    };

    const deleteChat = async ( subtopicId: number, chatId: number ) => {
        if ( isBackendless ) {
            if ( activeSubtopic.value && activeSubtopic.value.id === subtopicId ) {
                activeSubtopic.value.chats = ( activeSubtopic.value.chats ?? [] ).filter( c => c.id !== chatId );
            }

            return;
        }

        subtopicError.value = null;

        try {
            const res = await request.deleteRequest( `/chats/delete/${ chatId }` );

            if ( !res.ok ) {
                throw new Error( `Failed to delete chat (${ res.status })` );
            }

            await fetchSubtopicDetails( subtopicId );
        } catch ( err ) {
            subtopicError.value = err instanceof Error ? err.message : 'Failed to delete chat';
        }
    };

    const updateSubtopicAssetAssociation = async (
        subtopicId: number,
        assetId: number,
        action: 'associate' | 'deassociate'
    ): Promise<boolean> => {
        subtopicError.value = null;

        if ( isBackendless ) {
            if ( activeSubtopic.value && activeSubtopic.value.id === subtopicId ) {
                const current = activeSubtopic.value.assets ?? [];

                if ( action === 'associate' ) {
                    const found = assetsList.value.find( a => a.id === assetId );

                    if ( found && !current.some( a => a.id === assetId ) ) {
                        activeSubtopic.value.assets = [
                            ...current,
                            found
                        ];
                    }
                } else {
                    activeSubtopic.value.assets = current.filter( a => a.id !== assetId );
                }
            }

            return true;
        }

        try {
            const res = await request.patch(
                `/subtopics/${ action }/assets/${ subtopicId }`,
                JSON.stringify( [ assetId ] )
            );

            if ( !res.ok ) {
                throw new Error( `Failed to ${ action } asset (${ res.status })` );
            }

            await fetchSubtopicDetails( subtopicId );

            return true;
        } catch ( err ) {
            subtopicError.value = err instanceof Error
                ? err.message
                : `Failed to ${ action === 'associate' ? 'attach' : 'remove' } asset`;

            return false;
        }
    };

    const associateAssetToSubtopic = ( subtopicId: number, assetId: number ): Promise<boolean> => {
        return updateSubtopicAssetAssociation( subtopicId, assetId, 'associate' );
    };

    const deassociateAssetFromSubtopic = ( subtopicId: number, assetId: number ): Promise<boolean> => {
        return updateSubtopicAssetAssociation( subtopicId, assetId, 'deassociate' );
    };

    const removeAssetLocally = ( assetId: number ) => {
        if ( activeSubtopic.value?.assets ) {
            activeSubtopic.value.assets = activeSubtopic.value.assets.filter( a => a.id !== assetId );
        }
    };

    const bulkCreateTechTree = async ( subjectId: number, tree: GeneratedTechTree ): Promise<boolean> => {
        error.value = null;

        if ( isBackendless ) {
            const baseId = Date.now();
            const nodeMap = new Map<number, ModelSubtopic>();

            for ( const [
                idx,
                item
            ] of tree.subtopics.entries() ) {
                nodeMap.set( item.id, {
                    'id': baseId + idx,
                    'name': item.name,
                    'icon': 'mdi-sitemap',
                    'progress': 0,
                    'updatedAt': new Date().toISOString(),
                    'children': []
                } );
            }

            for ( const edge of tree.edges ) {
                const fromNode = nodeMap.get( edge.from );
                const toNode = nodeMap.get( edge.to );

                if ( fromNode && toNode ) {
                    fromNode.children = [
                        ...fromNode.children ?? [],
                        toNode
                    ];
                }
            }

            subtopics.value = Array.from( nodeMap.values() );

            return true;
        }

        try {
            const payload = toBulkCreatePayload( subjectId, tree );
            const res = await request.put( '/subjects/techtree/create', JSON.stringify( payload ) );

            if ( !res.ok ) {
                throw new Error( `Failed to save tech tree (${ res.status })` );
            }

            await fetchTechTree( subjectId );

            return true;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to save generated tech tree';

            return false;
        }
    };

    const appendTechTreeBranches = async (
        subjectId: number,
        update: GeneratedTechTreeUpdate
    ): Promise<boolean> => {
        error.value = null;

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

            const clonedRoots = subtopics.value.map( st => cloneSubtopicTree( st ) );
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

            subtopics.value = [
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

            await fetchTechTree( subjectId );

            return true;
        } catch ( err ) {
            error.value = err instanceof Error ? err.message : 'Failed to append new tech tree branches';

            if ( createdAny ) {
                await fetchTechTree( subjectId );
            }

            return false;
        }
    };

    return {
        subtopics,
        activeSubtopic,
        loading,
        error,
        subtopicLoading,
        subtopicError,
        fetchTechTree,
        createSubtopic,
        bulkCreateTechTree,
        appendTechTreeBranches,
        fetchSubtopicDetails,
        createAndAttachChat,
        deleteChat,
        associateAssetToSubtopic,
        deassociateAssetFromSubtopic,
        removeAssetLocally
    };
};
