<script setup lang="ts">
    import {
        computed,
        ref,
        watch
    } from 'vue';
    import {
        AB_TEST_ENABLED
    } from '@/ts/abtest';
    import {
        agreeToEthics
    } from '@/ts/util/user';
    import {
        useAuthStore
    } from '@/stores/authstore';
    import {
        useRouter
    } from 'vue-router';

    const authStore = useAuthStore();
    const router = useRouter();
    const hasAgreed = ref( false );
    const submitting = ref( false );
    const errorMessage = ref<string | null>( null );
    const ethicsAgreementUrl = ( import.meta.env.VITE_ETHICS_AGREEMENT_URL as string | undefined ) || '/ethics-agreement.pdf';
    const isOpen = computed( {
        'get': () => AB_TEST_ENABLED && authStore.isAuth && authStore.isAbTestParticipant && authStore.ethicsAgreed === false,
        'set': () => { /* Persistent consent dialog cannot be dismissed without accepting. */ }
    } );

    watch( isOpen, open => {
        if ( open ) {
            hasAgreed.value = false;
            errorMessage.value = null;
        }
    } );

    const submitConsent = async () => {
        if ( !hasAgreed.value || submitting.value ) {
            return;
        }

        submitting.value = true;
        errorMessage.value = null;

        try {
            await agreeToEthics();

            if ( router.currentRoute.value.name !== 'techtree' ) {
                await router.push( {
                    'name': 'techtree'
                } );
            }
        } catch ( error ) {
            errorMessage.value = error instanceof Error
                ? error.message
                : 'Failed to submit ethics consent. Please try again.';
        } finally {
            submitting.value = false;
        }
    };
</script>

<template>
    <v-dialog
        v-model="isOpen"
        max-width="580"
        persistent
        scrollable
    >
        <v-sheet
            class="ethics-consent-dialog__sheet pa-6"
            rounded="lg"
        >
            <h2 class="ethics-consent-dialog__title mb-4">
                Welcome to StudyPhoenix!
            </h2>

            <div class="ethics-consent-dialog__body">
                <p class="mb-3">
                    Thanks for your interest in participating in our study. To participate, we kindly ask you to read
                    through and accept our
                    <a
                        class="ethics-consent-dialog__link"
                        :href="ethicsAgreementUrl"
                        rel="noopener noreferrer"
                        target="_blank"
                    >ethics agreement</a>.
                    If you have any questions or concerns, please don't hesitate to contact a member of the research team.
                </p>

                <p class="mb-3">
                    Please note that your participation in this study is entirely voluntary.
                </p>

                <p class="mb-4">
                    If you are ready to start, please toggle the switch below and click Start Study.
                </p>
            </div>

            <v-alert
                v-if="errorMessage"
                class="mb-4"
                closable
                density="compact"
                :icon="false"
                type="error"
                variant="tonal"
                @click:close="errorMessage = null"
            >
                {{ errorMessage }}
            </v-alert>

            <v-switch
                v-model="hasAgreed"
                class="ethics-consent-dialog__switch mb-6"
                color="primary"
                density="comfortable"
                hide-details
            >
                <template #label>
                    <span class="ethics-consent-dialog__switch-label">
                        By enabling this switch, I, the participant, confirm that I have read and agree to the ethics
                        agreement as set forth
                        <a
                            class="ethics-consent-dialog__link"
                            :href="ethicsAgreementUrl"
                            rel="noopener noreferrer"
                            target="_blank"
                            @click.stop
                        >in this document</a>.
                    </span>
                </template>
            </v-switch>

            <div class="d-flex justify-end">
                <v-btn
                    color="primary"
                    :disabled="!hasAgreed || submitting"
                    :loading="submitting"
                    variant="flat"
                    @click="submitConsent"
                >
                    Start Study
                </v-btn>
            </div>
        </v-sheet>
    </v-dialog>
</template>

<style scoped lang="scss">
    .ethics-consent-dialog {
        &__title {
            font-size: 1.35rem;
            font-weight: 700;
            line-height: 1.3;
        }

        &__body {
            color: rgba(var(--v-theme-on-surface), 0.87);
            font-size: 0.95rem;
            line-height: 1.6;
        }

        &__link {
            color: rgb(var(--v-theme-primary));
            font-weight: 500;
            text-decoration: underline;
        }

        &__switch {
            padding: 0.75rem 1rem;
            border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
            border-radius: 8px;
            background-color: rgba(var(--v-theme-on-surface), 0.03);
        }

        &__switch-label {
            color: rgba(var(--v-theme-on-surface), 0.9);
            font-size: 0.9rem;
            line-height: 1.45;
        }
    }
</style>
