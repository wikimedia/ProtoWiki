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
      <h1 class="welcome-step__title">
        All the world’s knowledge
      </h1>
      <p>
        Wikipedia is a free online encyclopedia with 65 million articles collaboratively written and
        maintained in more than 300 languages by a community of volunteers.
      </p>
      <p>
        <a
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
  gap: var(--spacing-100, 16px);
  padding: var(--spacing-250, 40px) var(--spacing-150, 24px) 0;
}

.welcome-step__copy h1,
.welcome-step__copy p {
  margin: 0;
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

