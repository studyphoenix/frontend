<script setup lang="ts">
    import '@/styles/app-page.scss';
    import {
        computed,
        onMounted,
        ref
    } from 'vue';
    import AppHeroSection from '@/components/app/AppHeroSection.vue';
    import AppSubjectsSection from '@/components/app/AppSubjectsSection.vue';
    import type {
        ModelSubject
    } from '@/ts/types/api';
    import SideBar from '@/components/SideBar.vue';
    import {
        useRouter
    } from 'vue-router';
    import {
        useStateStore
    } from '@/stores/statestore';

    const stateStore = useStateStore();
    const router = useRouter();
    const isLoadingSubjects = ref( true );
    const lastOpenedSubject = computed<ModelSubject | null>( () => {
        if ( !Number.isFinite( stateStore.selectedSubject ) || stateStore.selectedSubject <= 0 ) {
            return null;
        }

        return stateStore.subjects.find( s => s.id === stateStore.selectedSubject ) ?? null;
    } );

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
            <AppHeroSection
                :has-subjects="stateStore.subjects.length > 0"
                :last-opened-subject="lastOpenedSubject"
                @open-subject="openSubject"
            />

            <AppSubjectsSection
                :last-opened-subject-id="lastOpenedSubject?.id ?? null"
                :loading="isLoadingSubjects"
                @open-subject="openSubject"
                @retry="loadSubjects"
            />
        </div>
    </div>
</template>
