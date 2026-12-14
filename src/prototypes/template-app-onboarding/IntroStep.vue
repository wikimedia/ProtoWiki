<script setup lang="ts">
/**
 * Illustration + headline + body copy layout used by the Data & Privacy,
 * Languages and Follow-your-curiosity steps.
 */
interface Props {
  image: string
  title: string
  /** Center the illustration + copy vertically in the screen. */
  centered?: boolean
}

const props = withDefaults(defineProps<Props>(), { centered: false })
</script>

<template>
  <div
    class="intro-step"
    :class="{ 'intro-step--centered': props.centered }"
  >
    <div class="intro-step__image">
      <img
        :src="props.image"
        alt=""
        width="124"
        height="124"
      >
    </div>
    <h1 class="intro-step__title">
      {{ props.title }}
    </h1>
    <div class="intro-step__body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.intro-step {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100, 16px);
  padding: 96px var(--spacing-150, 24px) var(--spacing-150, 24px);
  color: var(--color-base);
}

.intro-step--centered {
  flex: 1;
  justify-content: center;
  padding-top: var(--spacing-150, 24px);
}

.intro-step--centered .intro-step__body :deep(p:last-child) {
  margin-bottom: 0;
}

.intro-step__image {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-100, 16px) 0;
  height: 125px;
  box-sizing: border-box;
}

.intro-step__image img {
  width: 124px;
  height: 124px;
  object-fit: cover;
}

.intro-step__title {
  margin: 0;
}

.intro-step__body :deep(p) {
  margin: 0 0 var(--spacing-150, 24px);
}
</style>
