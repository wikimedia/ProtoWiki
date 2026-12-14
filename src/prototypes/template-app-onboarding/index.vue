<script setup lang="ts">
definePage({
  meta: {
    title: 'Onboarding',
    description: "Template for the app's first-run onboarding flow.",
    category: 'template',
    platform: 'app',
    icon: cdxIconLogoWikipedia,
  },
})

/**
 * First-run onboarding for the Android app, from the "Onboarding: entry
 * point - social" Figma flow:
 *
 *   welcome → data & privacy → languages
 *   → follow your curiosity → interests → first tab → building feed → Home
 *
 * `?step=<name>` opens a given step directly, handy for reviews.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cdxIconLogoWikipedia } from '@wikimedia/codex-icons'

import MobileWrapper from '@/components/MobileWrapper.vue'

import puzzleCuriosity from './assets/puzzle-curiosity.png'
import puzzleLanguages from './assets/puzzle-languages.png'
import puzzlePrivacy from './assets/puzzle-privacy.png'
import BuildingFeedStep from './BuildingFeedStep.vue'
import FirstTabStep from './FirstTabStep.vue'
import InterestsStep from './InterestsStep.vue'
import IntroStep from './IntroStep.vue'
import OnboardingToolbar from './OnboardingToolbar.vue'
import WelcomeStep from './WelcomeStep.vue'

const STEPS = [
  'welcome',
  'privacy',
  'languages',
  'curiosity',
  'interests',
  'first-tab',
  'feed',
] as const
type Step = (typeof STEPS)[number]

/** Personalization steps show Skip + page dots (1 of 3 … 3 of 3). */
const PERSONALIZATION: Step[] = ['curiosity', 'interests', 'first-tab']

const HOME_ROUTE = '/template-app-home'

const route = useRoute()
const router = useRouter()

function initialStep(): Step {
  const q = route.query.step
  return typeof q === 'string' && (STEPS as readonly string[]).includes(q) ? (q as Step) : 'welcome'
}

const step = ref<Step>(initialStep())

const dotIndex = computed(() => PERSONALIZATION.indexOf(step.value))

function goTo(next: Step): void {
  step.value = next
}

function next(): void {
  const i = STEPS.indexOf(step.value)
  if (i < STEPS.length - 1) goTo(STEPS[i + 1])
}

function finish(): void {
  router.push(HOME_ROUTE)
}

// "Let's build your feed..." is a short interstitial before Home.
let feedTimer: ReturnType<typeof setTimeout> | undefined
watch(
  step,
  (s) => {
    clearTimeout(feedTimer)
    if (s === 'feed') feedTimer = setTimeout(finish, 3000)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(feedTimer))
</script>

<template>
  <MobileWrapper>
    <div
      class="onboarding"
      :class="`onboarding--${step}`"
    >
      <Transition
        name="onboarding-fade"
        mode="out-in"
      >
        <div
          :key="step"
          class="onboarding__screen"
        >
          <WelcomeStep v-if="step === 'welcome'" />

          <IntroStep
            v-else-if="step === 'privacy'"
            :image="puzzlePrivacy"
            title="Data & Privacy"
            centered
          >
            <p>
              We believe that you should not have to provide personal information to participate in
              the free knowledge movement. Usage data collected for this app is anonymous.
            </p>
            <p>
              Learn more about our
              <a
                href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy"
                target="_blank"
              >privacy policy</a>
              and
              <a
                href="https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use"
                target="_blank"
              >terms of use</a>
            </p>
          </IntroStep>

          <IntroStep
            v-else-if="step === 'languages'"
            :image="puzzleLanguages"
            title="Read in more than 300 languages"
            centered
          >
            <p class="onboarding__languages-intro">
              We’ve noticed the following languages on your device:
            </p>
            <ul class="onboarding__languages">
              <li>
                <strong>English</strong>
                <small>Primary</small>
              </li>
              <li lang="zh">
                中文
              </li>
            </ul>
            <a
              href="#"
              @click.prevent
            >Add or edit your languages</a>
          </IntroStep>

          <IntroStep
            v-else-if="step === 'curiosity'"
            :image="puzzleCuriosity"
            title="Follow your curiosity"
            centered
          >
            <p>Select topics that interest you and we will personalize your feed.</p>
            <p>We collect minimal data that is anonymized.</p>
          </IntroStep>

          <InterestsStep v-else-if="step === 'interests'" />
          <FirstTabStep v-else-if="step === 'first-tab'" />
          <BuildingFeedStep v-else-if="step === 'feed'" />
        </div>
      </Transition>

      <OnboardingToolbar
        v-if="step !== 'feed'"
        class="onboarding__toolbar"
        :dark="step === 'welcome'"
        :show-skip="dotIndex >= 0"
        :dots="dotIndex >= 0 ? PERSONALIZATION.length : 0"
        :active-dot="dotIndex"
        @next="next"
        @skip="goTo('feed')"
      />
    </div>
  </MobileWrapper>
</template>

<style scoped>
.onboarding {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background-color: var(--background-color-base);
}

.onboarding__screen {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

/* The welcome hero runs under a translucent toolbar. */
.onboarding--welcome .onboarding__toolbar {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
}

.onboarding--welcome .onboarding__screen {
  padding-bottom: 63px;
  background-color: #000;
}

.onboarding__languages-intro {
  margin-bottom: var(--spacing-100, 16px) !important;
}

.onboarding__languages {
  margin: 0 0 var(--spacing-100, 16px);
  padding: 0;
  list-style: none;
}

.onboarding__languages li {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-75, 12px) 0;
  border-bottom: 0.5px solid var(--border-color-subtle);
}

.onboarding__languages li:first-child {
  border-top: 0.5px solid var(--border-color-subtle);
}

.onboarding__languages small {
  color: var(--color-subtle);
}

.onboarding-fade-enter-active,
.onboarding-fade-leave-active {
  transition: opacity 150ms ease;
}

.onboarding-fade-enter-from,
.onboarding-fade-leave-to {
  opacity: 0;
}
</style>

<style>
/* Screen titles: Codex Heading 3 (the sans-serif bold heading) on both
   platforms. Unscoped so it reaches the h1 in every step component. */
.onboarding h1 {
  font-family: var(--font-family-base);
  font-size: var(--font-size-x-large);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-x-large);
}

/* iOS only: the Welcome title keeps the serif Codex Heading 1 style.
   The platform attribute lives on <html>. */
[data-app-platform='ios'] .onboarding .welcome-step__title {
  font-family: var(--font-family-serif);
  font-size: var(--font-size-xxx-large);
  font-weight: var(--font-weight-normal);
  line-height: var(--line-height-xxx-large);
}
</style>
