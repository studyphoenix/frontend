<script setup lang="ts">
    import {
        computed,
        ref
    } from 'vue';
    import CreateSubjectDialog from '@/components/subjects/CreateSubjectDialog.vue';
    import type {
        ModelSubject
    } from '@/ts/types/api';
    import SubjectContextMenu from '@/components/subjects/SubjectContextMenu.vue';
    import {
        useStateStore
    } from '@/stores/statestore';

    const props = defineProps<{
        'loading': boolean;
        'lastOpenedSubjectId': number | null;
    }>();
    const emit = defineEmits<{
        'open-subject': [ subject: ModelSubject ];
        'retry': [];
    }>();
    const stateStore = useStateStore();
    const isCreateDialogOpen = ref( false );
    const contextMenuSubject = ref<ModelSubject | null>( null );
    const contextMenuPosition = ref( {
        'x': 0,
        'y': 0
    } );
    const sortedSubjects = computed<ModelSubject[]>( () => {
        const lastId = props.lastOpenedSubjectId ?? -1;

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
        'name': string;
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
</script>

<template>
    <section aria-labelledby="app-subjects-heading" class="app-section">
        <div class="app-section__header">
            <div class="app-section__title-group">
                <h2 id="app-subjects-heading" class="app-section__heading">
                    Your Subjects
                </h2>
                <v-chip
                    v-if="!props.loading && stateStore.subjects.length > 0"
                    size="x-small"
                    variant="tonal"
                >
                    {{ stateStore.subjects.length }}
                </v-chip>
            </div>

            <div
                v-if="!props.loading && stateStore.subjects.length > 0"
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

        <div v-if="props.loading" class="app-subject-grid">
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
                    @click="emit( 'retry' )"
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
                @click="emit( 'open-subject', subject )"
                @contextmenu.prevent.stop="openContextMenuFromMouse( $event, subject )"
                @keydown.enter="emit( 'open-subject', subject )"
                @keydown.space.prevent="emit( 'open-subject', subject )"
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
                            v-if="props.lastOpenedSubjectId === subject.id"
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
