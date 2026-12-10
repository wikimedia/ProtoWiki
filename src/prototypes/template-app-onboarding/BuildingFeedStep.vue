<script setup lang="ts">
/**
 * "Let's build your feed..." — closing loading screen. Shows the Explore
 * feed animation (a phone with article cards floating around it) as a GIF,
 * with a light and a dark version that follow the theme.
 */
import feedDark from './assets/explore-feed-dark.gif'
import feedLight from './assets/explore-feed-light.gif'
</script>

<template>
  <div class="feed-step">
    <h1 class="feed-step__title">
      Let's build your feed...
    </h1>

    <img
      class="feed-step__animation feed-step__animation--light"
      :src="feedLight"
      alt="Article cards gathering around a phone"
    >
    <img
      class="feed-step__animation feed-step__animation--dark"
      :src="feedDark"
      alt="Article cards gathering around a phone"
    >
  </div>
</template>

<style scoped>
.feed-step {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: var(--spacing-100, 16px);
  padding: 80px var(--spacing-150, 24px) 91px;
  color: var(--color-base);
}

.feed-step__title {
  margin: 0;
}

/* 329 × 252 source, shown at the design's 240px width. */
.feed-step__animation {
  align-self: center;
  width: 240px;
  aspect-ratio: 329 / 252;
}

.feed-step__animation--dark {
  display: none;
}
</style>

<style>
/* Swap to the dark-background GIF in dark mode. Unscoped because the
   theme attribute lives on an ancestor (usually <html>). */
[data-theme='dark'] .feed-step__animation--light {
  display: none;
}

[data-theme='dark'] .feed-step__animation--dark {
  display: block;
}
</style>
