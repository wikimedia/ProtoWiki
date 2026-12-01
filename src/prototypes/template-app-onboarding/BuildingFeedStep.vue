<script setup lang="ts">
/**
 * "Let's build your feed..." — closing loading screen. Plays the Explore
 * feed Lottie animation (a phone with article cards floating around it).
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import lottie, { type AnimationItem } from 'lottie-web/build/player/lottie_svg'

import animationData from './assets/explore-feed-animation.json'

const container = ref<HTMLElement | null>(null)
let animation: AnimationItem | undefined

onMounted(() => {
  if (!container.value) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  animation = lottie.loadAnimation({
    container: container.value,
    renderer: 'svg',
    loop: true,
    autoplay: !reduceMotion,
    // lottie mutates the data it is given; clone so re-entering the step works.
    animationData: structuredClone(animationData),
  })
  if (reduceMotion) animation.goToAndStop(0, true)
})

onBeforeUnmount(() => {
  animation?.destroy()
})
</script>

<template>
  <div class="feed-step">
    <h1 class="onb-headline feed-step__title">
      Let's build your feed...
    </h1>

    <div
      ref="container"
      class="feed-step__animation"
      role="img"
      aria-label="Article cards gathering around a phone"
    />
  </div>
</template>

<style scoped>
.feed-step {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  padding: 80px 24px 91px;
  color: var(--color-base);
}

/* 329 × 252 source, shown at the design's 240px width. */
.feed-step__animation {
  align-self: center;
  width: 240px;
  aspect-ratio: 329 / 252;
}
</style>
