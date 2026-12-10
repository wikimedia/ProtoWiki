<script setup lang="ts">
/**
 * Bottom bar shared by every onboarding step: optional Skip, optional
 * page dots, and the forward arrow.
 */
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconArrowNext } from '@wikimedia/codex-icons'

interface Props {
  /** Show the Skip button on the left. */
  showSkip?: boolean
  /** Number of dots; 0 hides them. */
  dots?: number
  /** Zero-based index of the active dot. */
  activeDot?: number
  /** Translucent black bar for the dark welcome screen. */
  dark?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showSkip: false,
  dots: 0,
  activeDot: 0,
  dark: false,
})

const emit = defineEmits<{
  next: []
  skip: []
}>()
</script>

<template>
  <div
    class="onboarding-toolbar"
    :class="{ 'onboarding-toolbar--dark': props.dark }"
    :data-theme="props.dark ? 'dark' : undefined"
  >
    <CdxButton
      v-if="props.showSkip"
      class="onboarding-toolbar__skip"
      weight="quiet"
      @click="emit('skip')"
    >
      Skip
    </CdxButton>
    <span
      v-else
      class="onboarding-toolbar__spacer"
    />

    <div
      v-if="props.dots > 0"
      class="onboarding-toolbar__dots"
      aria-hidden="true"
    >
      <span
        v-for="i in props.dots"
        :key="i"
        class="onboarding-toolbar__dot"
        :class="{ 'onboarding-toolbar__dot--active': i - 1 === props.activeDot }"
      />
    </div>

    <CdxButton
      class="onboarding-toolbar__next"
      action="progressive"
      weight="quiet"
      aria-label="Next"
      @click="emit('next')"
    >
      <CdxIcon :icon="cdxIconArrowNext" />
    </CdxButton>
  </div>
</template>

<style scoped>
.onboarding-toolbar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  min-height: 53px;
  padding: 0 var(--spacing-50, 8px);
  border-top: 0.5px solid var(--border-color-subtle);
  background-color: var(--background-color-base);
}

.onboarding-toolbar--dark {
  border-top-color: #000;
  background-color: rgba(0, 0, 0, 0.7);
}

.onboarding-toolbar__spacer {
  width: 1px;
}

.onboarding-toolbar__skip.cdx-button {
  color: var(--color-placeholder);
}

.onboarding-toolbar__next.cdx-button {
  min-width: 56px;
  min-height: 48px;
}

.onboarding-toolbar__dots {
  position: absolute;
  left: 50%;
  display: flex;
  gap: var(--spacing-75, 12px);
  transform: translateX(-50%);
}

.onboarding-toolbar__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: var(--color-disabled);
}

.onboarding-toolbar__dot--active {
  background-color: var(--color-progressive);
}
</style>
