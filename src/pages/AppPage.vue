<script setup lang="ts">
    import '@/styles/app-page.scss';
    import {
        computed,
        onMounted,
        ref
    } from 'vue';
    import CreateSubjectDialog from '@/components/subjects/CreateSubjectDialog.vue';
    import type {
        ModelSubject
    } from '@/ts/types/api';
    import SideBar from '@/components/SideBar.vue';
    import SubjectContextMenu from '@/components/subjects/SubjectContextMenu.vue';
    import {
        openAssetManager
    } from '@/composables/asset-manager';
    import {
        useAuthStore
    } from '@/stores/authstore';
    import {
        useRouter
    } from 'vue-router';
    import {
        useStateStore
    } from '@/stores/statestore';

    const authStore = useAuthStore();
    const stateStore = useStateStore();
    const router = useRouter();
    const isLoadingSubjects = ref( true );
    const isCreateDialogOpen = ref( false );
    const contextMenuSubject = ref<ModelSubject | null>( null );
    const contextMenuPosition = ref( {
        'x': 0,
        'y': 0
    } );
    const greetingText = computed( () => {
        const name = authStore.username.trim();

        return name ? `Welcome back, ${ name }` : 'Welcome back';
    } );
    const lastOpenedSubject = computed<ModelSubject | null>( () => {
        if ( !Number.isFinite( stateStore.selectedSubject ) || stateStore.selectedSubject <= 0 ) {
            return null;
        }

        return stateStore.subjects.find( s => s.id === stateStore.selectedSubject ) ?? null;
    } );
    const sortedSubjects = computed<ModelSubject[]>( () => {
        const lastId = lastOpenedSubject.value?.id ?? -1;

        return [ ...stateStore.subjects ].sort( ( a, b ) => {
            if ( a.id === lastId ) {
                return -1;
            }

            if ( b.id === lastId ) {
                return 1;
            }

            const timeA = Date.parse( a.updatedAt );
            const timeB = Date.parse( b.updatedAt );
            const safeA = Number.isNaN( timeA ) ? 0 : timeA;
            const safeB = Number.isNaN( timeB ) ? 0 : timeB;

            return safeB - safeA;
        } );
    } );
    const heroSubtitle = computed( () => {
        if ( lastOpenedSubject.value ) {
            return `Pick up where you left off in ${ lastOpenedSubject.value.name } or choose another subject below.`;
        }

        if ( stateStore.subjects.length > 0 ) {
            return 'Choose a subject below to continue studying or manage your materials.';
        }

        return 'Create your first subject or upload lecture materials to get started.';
    } );

    const getSubjectIcon = ( icon: string ): string => {
        const trimmed = icon.trim();

        return trimmed.startsWith( 'mdi-' ) ? trimmed : 'mdi-book-open-variant';
    };

    const formatUpdatedAt = ( value: string ): string => {
        const date = new Date( value );

        if ( Number.isNaN( date.getTime() ) ) {
            return 'Recently updated';
        }

        return `Updated ${ date.toLocaleDateString( undefined, {
            'month': 'short',
            'day': 'numeric'
        } ) }`;
    };

    const clampMenuPosition = ( rawX: number, rawY: number ) => {
        return {
            'x': Math.max( 8, Math.min( rawX, window.innerWidth - 188 ) ),
            'y': Math.max( 8, Math.min( rawY, window.innerHeight - 104 ) )
        };
    };

    const openContextMenuFromMouse = ( event: MouseEvent, subject: ModelSubject ) => {
        contextMenuSubject.value = subject;
        contextMenuPosition.value = clampMenuPosition( event.clientX, event.clientY );
    };

    const openContextMenuFromButton = ( event: MouseEvent, subject: ModelSubject ) => {
        if ( contextMenuSubject.value?.id === subject.id ) {
            contextMenuSubject.value = null;

            return;
        }

        const target = event.currentTarget as HTMLElement | null;
        const rect = target?.getBoundingClientRect();

        contextMenuSubject.value = subject;
        contextMenuPosition.value = rect
            ? clampMenuPosition( rect.right - 160, rect.bottom + 4 )
            : clampMenuPosition( event.clientX, event.clientY );
    };

    const handleSubjectRenamed = ( update: {
        'id': number;
        'name': string
    } ) => {
        stateStore.subjects = stateStore.subjects.map( subject => {
            return subject.id === update.id
                ? {
                    ...subject,
                    'name': update.name
                }
                : subject;
        } );
        contextMenuSubject.value = null;
    };

    const handleSubjectDeleted = ( subjectId: number ) => {
        stateStore.subjects = stateStore.subjects.filter( subject => subject.id !== subjectId );

        if ( stateStore.selectedSubject === subjectId ) {
            stateStore.selectedSubject = -1;
            stateStore.selectedSubtopic = -1;
            stateStore.selectedChat = -1;

            try {
                localStorage.removeItem( 'sp-selected-subject' );
                localStorage.removeItem( 'sp-selected-subtopic' );
                localStorage.removeItem( 'sp-selected-chat' );
            } catch { /* */ }
        }

        contextMenuSubject.value = null;
    };

    const openSubject = ( subject: ModelSubject ) => {
        stateStore.selectedSubject = subject.id;

        try {
            localStorage.setItem( 'sp-selected-subject', String( subject.id ) );
        } catch { /* */ }

        void router.push( {
            'name': 'techtree'
        } );
    };

    const loadSubjects = async () => {
        isLoadingSubjects.value = true;

        try {
            await stateStore.fetchSubjects();
        } finally {
            isLoadingSubjects.value = false;
        }
    };

    onMounted( () => {
        void loadSubjects();
    } );
</script>

<template>
    <SideBar />

    <div class="app-page">
        <div class="app-shell">
            <header class="app-hero">
                <div class="app-hero__identity">
                    <img
                        alt="StudyPhoenix logo"
                        class="app-hero__logo"
                        height="64"
                        src="/web-app-manifest-512x512.png"
                        width="64"
                    >

                    <div>
                        <h1 class="app-hero__title">
                            {{ greetingText }}
                        </h1>
                        <p class="app-hero__subtitle">
                            {{ heroSubtitle }}
                        </p>
                    </div>
                </div>

                <div class="app-hero__actions">
                    <v-btn
                        v-if="lastOpenedSubject"
                        append-icon="mdi-arrow-right"
                        color="primary"
                        size="large"
                        @click="openSubject( lastOpenedSubject )"
                    >
                        Continue studying
                    </v-btn>

                    <v-btn
                        color="on-surface"
                        prepend-icon="mdi-folder-multiple-outline"
                        size="large"
                        variant="outlined"
                        @click="openAssetManager( 'default' )"
                    >
                        Asset Manager
                    </v-btn>
                </div>
            </header>

            <section aria-labelledby="app-subjects-heading" class="app-section">
                <div class="app-section__header">
                    <div class="app-section__title-group">
                        <h2 id="app-subjects-heading" class="app-section__heading">
                            Your Subjects
                        </h2>
                        <v-chip
                            v-if="!isLoadingSubjects && stateStore.subjects.length > 0"
                            size="x-small"
                            variant="tonal"
                        >
                            {{ stateStore.subjects.length }}
                        </v-chip>
                    </div>

                    <div
                        v-if="!isLoadingSubjects && stateStore.subjects.length > 0"
                        class="app-section__actions"
                    >
                        <v-btn
                            color="primary"
                            prepend-icon="mdi-plus"
                            size="small"
                            variant="text"
                            @click="isCreateDialogOpen = true"
                        >
                            New Subject
                        </v-btn>
                    </div>
                </div>

                <div v-if="isLoadingSubjects" class="app-subject-grid">
                    <v-skeleton-loader
                        v-for="index in 3"
                        :key="index"
                        class="app-card rounded-xl"
                        type="list-item-avatar-two-line"
                    />
                </div>

                <v-alert
                    v-else-if="stateStore.subjectsError"
                    density="comfortable"
                    type="error"
                    variant="tonal"
                >
                    <div class="d-flex flex-wrap align-center justify-space-between ga-3">
                        <span>{{ stateStore.subjectsError }}</span>
                        <v-btn
                            color="error"
                            size="small"
                            variant="outlined"
                            @click="loadSubjects"
                        >
                            Retry
                        </v-btn>
                    </div>
                </v-alert>

                <v-card
                    v-else-if="stateStore.subjects.length === 0"
                    class="app-card app-empty"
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
                        <v-icon icon="mdi-book-plus-outline" size="26" />
                    </v-avatar>
                    <h3 class="text-h6 font-weight-bold mb-2">
                        No subjects yet
                    </h3>
                    <p class="app-empty__copy text-body-2">
                        Create a subject, upload your slides and notes and organize your course materials in one place.
                    </p>
                    <v-btn
                        color="primary"
                        prepend-icon="mdi-plus"
                        @click="isCreateDialogOpen = true"
                    >
                        Create Subject
                    </v-btn>
                </v-card>

                <div v-else class="app-subject-grid">
                    <v-card
                        v-for="subject in sortedSubjects"
                        :key="subject.id"
                        class="app-card app-card--interactive app-subject-card pa-5"
                        rounded="xl"
                        tabindex="0"
                        variant="flat"
                        @click="openSubject( subject )"
                        @contextmenu.prevent.stop="openContextMenuFromMouse( $event, subject )"
                        @keydown.enter="openSubject( subject )"
                        @keydown.space.prevent="openSubject( subject )"
                    >
                        <div class="d-flex align-center justify-space-between ga-2">
                            <v-avatar
                                color="primary"
                                rounded="lg"
                                size="40"
                                variant="tonal"
                            >
                                <v-icon :icon="getSubjectIcon( subject.icon )" size="22" />
                            </v-avatar>

                            <div class="d-flex align-center ga-1">
                                <v-chip
                                    v-if="lastOpenedSubject?.id === subject.id"
                                    color="primary"
                                    size="x-small"
                                    variant="tonal"
                                >
                                    Last opened
                                </v-chip>

                                <v-btn
                                    :aria-expanded="contextMenuSubject?.id === subject.id"
                                    aria-haspopup="menu"
                                    :aria-label="`Subject options for ${ subject.name }`"
                                    color="medium-emphasis"
                                    density="compact"
                                    icon="mdi-dots-vertical"
                                    size="small"
                                    variant="text"
                                    @click.stop="openContextMenuFromButton( $event, subject )"
                                    @keydown.enter.stop
                                    @keydown.space.stop
                                    @pointerdown.stop
                                />
                            </div>
                        </div>

                        <div class="text-subtitle-1 font-weight-bold text-truncate mt-4" :title="subject.name">
                            {{ subject.name }}
                        </div>

                        <div class="app-subject-card__footer">
                            <span>{{ formatUpdatedAt( subject.updatedAt ) }}</span>
                            <v-icon
                                class="app-subject-card__arrow"
                                icon="mdi-arrow-right"
                                size="18"
                            />
                        </div>
                    </v-card>
                </div>
            </section>
        </div>
    </div>

    <SubjectContextMenu
        v-if="contextMenuSubject"
        :position="contextMenuPosition"
        :subject="contextMenuSubject"
        @close="contextMenuSubject = null"
        @deleted="handleSubjectDeleted"
        @renamed="handleSubjectRenamed"
    />

    <CreateSubjectDialog v-model="isCreateDialogOpen" />
</template>
