<script setup lang="ts">
    import {
        computed,
        onMounted,
        ref,
        watch
    } from 'vue';
    import {
        useRoute,
        useRouter
    } from 'vue-router';
    import DetectiveModeView from '@/components/chat/DetectiveModeView.vue';
    import type {
        ModelChat
    } from '@/ts/types/api';
    import ProfessorModeView from '@/components/chat/ProfessorModeView.vue';
    import SideBar from '@/components/SideBar.vue';
    import StudentModeView from '@/components/chat/StudentModeView.vue';
    import {
        getChatModeMeta
    } from '@/ts/util/chat-modes';
    import {
        request
    } from '@janishutz/oidc-login-sdk-browser';

    const route = useRoute();
    const router = useRouter();
    const loading = ref( false );
    const chat = ref<ModelChat | null>( null );
    const isBackendless = import.meta.env.VITE_BACKENDLESS === 'true';
    const chatId = computed( () => {
        const raw = Number( route.params.id );

        return Number.isFinite( raw ) && raw > 0 ? raw : null;
    } );
    const displayName = computed( () => {
        if ( chat.value?.name ) {
            return chat.value.name;
        }

        if ( typeof route.query.name === 'string' && route.query.name.trim() ) {
            return route.query.name;
        }

        return chatId.value ? `Chat #${ chatId.value }` : 'Study Chat';
    } );
    const modeMeta = computed( () => {
        const rawMode = chat.value?.mode ?? Number( route.query.mode ?? 0 );

        return getChatModeMeta( rawMode );
    } );
    const isActiveMode = computed( () => {
        return [
            2,
            3
        ].includes( modeMeta.value.mode ) && ( Boolean( chat.value?.mode ) || Boolean( route.query.mode ) );
    } );
    const containerClass = computed( () => {
        if ( modeMeta.value.mode === 1 ) {
            return 'align-stretch mode-container pa-6';
        }

        if ( isActiveMode.value && modeMeta.value.mode === 2 ) {
            return 'align-stretch mode-container px-6 pt-3 pb-3';
        }

        if ( isActiveMode.value && modeMeta.value.mode === 3 ) {
            return 'align-stretch mode-container pa-4';
        }

        return 'align-center justify-center pa-6 text-center';
    } );
    const availableModes = computed( () => [
        {
            ...getChatModeMeta( 1 ),
            'description': 'Guided lectures and structured academic explanations.'
        },
        {
            ...getChatModeMeta( 2 ),
            'description': 'Interactive study chat with exercises and Q&A.'
        },
        {
            ...getChatModeMeta( 3 ),
            'description': 'Step-by-step Socratic hints side-by-side with your assets.'
        }
    ] );

    const selectMode = ( mode: number ) => {
        router.push( {
            'path': route.path,
            'query': {
                ...route.query,
                'mode': String( mode )
            }
        } );
    };

    const loadChat = async ( id: number | null ) => {
        if ( !id || isBackendless ) {
            chat.value = null;

            return;
        }

        loading.value = true;

        try {
            const res = await request.get( `/chats/get/${ id }` );

            if ( res.ok ) {
                chat.value = await res.json() as ModelChat;
            }
        } catch {
            chat.value = null;
        } finally {
            loading.value = false;
        }
    };

    watch( chatId, id => {
        loadChat( id );
    } );

    onMounted( () => {
        loadChat( chatId.value );
    } );
</script>

<template>
    <v-container
        class="fill-height d-flex flex-column"
        :class="containerClass"
        fluid
    >
        <SideBar />

        <div
            v-if="loading"
            class="py-8"
        >
            <v-progress-circular indeterminate />
        </div>

        <ProfessorModeView
            v-else-if="modeMeta.mode === 1"
            :chat="chat"
            :chat-id="chatId"
            :chat-name="displayName"
        />
        <StudentModeView
            v-else-if="isActiveMode && modeMeta.mode === 2"
            :chat-id="chatId"
            :chat-name="displayName"
        />

        <DetectiveModeView
            v-else-if="isActiveMode && modeMeta.mode === 3"
            :chat-id="chatId"
            :chat-name="displayName"
        />

        <div
            v-else
            class="w-100 mx-auto"
            style="max-width: 960px;"
        >
            <h1 class="text-h5 font-weight-bold mb-1">
                {{ displayName }}
            </h1>

            <p class="text-body-2 text-medium-emphasis mb-6">
                Select a mode to start your session
            </p>

            <v-row class="align-stretch mb-4">
                <v-col
                    v-for="item in availableModes"
                    :key="item.mode"
                    cols="12"
                    md="4"
                >
                    <v-card
                        class="mode-card pa-6 d-flex flex-column align-center h-100"
                        rounded="xl"
                        variant="flat"
                    >
                        <v-avatar
                            class="mb-4"
                            color="primary"
                            rounded="lg"
                            size="48"
                            variant="tonal"
                        >
                            <v-icon :icon="item.icon" size="26" />
                        </v-avatar>

                        <div class="text-subtitle-1 font-weight-bold mb-2">
                            {{ item.label }} Mode
                        </div>

                        <p class="text-body-2 text-medium-emphasis flex-grow-1 mb-5">
                            {{ item.description }}
                        </p>

                        <v-btn
                            block
                            color="primary"
                            variant="tonal"
                            @click="selectMode( item.mode )"
                        >
                            Start {{ item.label }} Mode
                        </v-btn>
                    </v-card>
                </v-col>
            </v-row>

            <v-btn
                color="on-surface"
                prepend-icon="mdi-arrow-left"
                to="/techtree"
                variant="text"
            >
                Back to Tech Tree
            </v-btn>
        </div>
    </v-container>
</template>

<style scoped lang="scss">
    .mode-container {
        height: 100dvh;
        flex-wrap: nowrap;
    }

    .mode-card {
        border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
        background-color: rgb(var(--v-theme-surface));
        transition: border-color 0.2s ease;

        &:hover {
            border-color: rgba(var(--v-theme-primary), 0.55);
        }
    }
</style>