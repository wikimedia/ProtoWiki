<script setup lang="ts">
/**
 * Illustration + headline + body copy layout used by the Data & Privacy,
 * Languages and Follow-your-curiosity steps.
 */
interface Props {
  image: string
  title: string
}

const props = defineProps<Props>()
</script>

<template>
  <div class="intro-step">
    <div class="intro-step__image">
      <img
        :src="props.image"
        alt=""
        width="124"
        height="124"
      >
    </div>
    <h1 class="onb-headline intro-step__title">
      {{ props.title }}
    </h1>
    <div class="onb-body intro-step__body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.intro-step {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 96px 24px 24px;
  color: var(--color-base);
}

.intro-step__image {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 0;
  height: 125px;
  box-sizing: border-box;
}

.intro-step__image img {
  width: 124px;
  height: 124px;
  object-fit: cover;
}

.intro-step__body :deep(p) {
  margin: 0 0 24px;
}
</style>
