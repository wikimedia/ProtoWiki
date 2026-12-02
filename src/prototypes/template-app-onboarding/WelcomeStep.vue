<script setup lang="ts">
import heroImage from './assets/welcome-hero.jpg'
import wordmark from './assets/wikipedia-wordmark.svg'
</script>

<template>
  <!-- data-theme="dark" re-keys Codex tokens so text reads light on black. -->
  <div
    class="welcome-step"
    data-theme="dark"
  >
    <div class="welcome-step__logo">
      <img
        :src="wordmark"
        alt="Wikipedia"
        width="141"
        height="21"
      >
    </div>
    <div class="welcome-step__copy">
      <h1 class="onb-headline welcome-step__title">
        All the world’s knowledge
      </h1>
      <p class="onb-body">
        Wikipedia is a free online encyclopedia with 65 million articles collaboratively written and
        maintained in more than 300 languages by a community of volunteers.
      </p>
      <p class="onb-body">
        <a
          class="onb-link"
          href="https://en.wikipedia.org/wiki/Wikipedia:About"
          target="_blank"
        >Learn more about Wikipedia</a>
      </p>
    </div>
    <img
      class="welcome-step__hero"
      :src="heroImage"
      alt=""
    >
  </div>
</template>

<style scoped>
.welcome-step {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  background-color: #000;
  color: var(--color-base);
}

.welcome-step__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60px;
}

.welcome-step__copy {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 40px 24px 0;
}

.welcome-step__copy .onb-link {
  color: var(--color-progressive);
}

.welcome-step__hero {
  display: block;
  width: calc(100% + 4px);
  height: 242px;
  margin: auto -2px 0;
  object-fit: cover;
  /* Fade the sky into the black background instead of a hard edge. */
  mask-image: linear-gradient(to bottom, transparent 0, #000 48px);
}
</style>

<style>
/* iOS: serif title, the same face and weight the app templates use for
   serif headings (e.g. the Home feed's featured article). Unscoped because
   the platform attribute lives on <html>. */
[data-app-platform='ios'] .welcome-step__title {
  font-family: var(--font-family-serif);
  font-weight: var(--font-weight-normal);
}
</style>
