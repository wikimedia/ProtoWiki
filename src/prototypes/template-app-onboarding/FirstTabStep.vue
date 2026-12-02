<script setup lang="ts">
/**
 * "What would you like to see first?" — pick the Explore feed's default tab.
 */
import { ref } from 'vue'
import { CdxRadio } from '@wikimedia/codex'

import coralReef from './assets/firsttab-coral-reef.jpg'
import paralympics from './assets/firsttab-paralympics.jpg'
import postsLattice from './assets/firsttab-posts-lattice.png'
import potd from './assets/firsttab-potd.jpg'
import ranunculaceae from './assets/firsttab-ranunculaceae.jpg'

interface MiniCard {
  title: string
  description: string
  image: string
  badge?: { label: string; tone: 'progressive' | 'success' | 'dark' }
  /** Paralympics art is top-anchored and tinted in the design. */
  tinted?: boolean
}

const choice = ref<'community' | 'personalized'>('community')

const COMMUNITY: MiniCard[] = [
  {
    title: 'Winter Paralympics',
    description: '2026 Winter Olympics\nMulti-sport event in Italy',
    image: paralympics,
    badge: { label: 'In the news', tone: 'progressive' },
    tinted: true,
  },
  {
    title: 'Picture of the day',
    description: 'Trier, the Römerbrücke over the Moselle. (Detail of the north side)',
    image: potd,
  },
]

const PERSONALIZED: MiniCard[] = [
  {
    title: 'Post’s lattice',
    description: 'Lattice in universal algebra',
    image: postsLattice,
    badge: { label: 'Logic', tone: 'success' },
  },
  {
    title: 'Ranunculaceae',
    description: 'Family of eudicot flowering plants',
    image: ranunculaceae,
    badge: { label: 'Nature', tone: 'success' },
  },
  {
    title: 'Coral reef',
    description:
      'Outcrop of rock in the sea formed by the growth and deposit of stony coral skeletons',
    image: coralReef,
    badge: { label: 'Nature', tone: 'dark' },
  },
]

const GROUPS = [
  { value: 'community' as const, label: 'Community-related content', cards: COMMUNITY },
  { value: 'personalized' as const, label: 'Personalized content', cards: PERSONALIZED },
]
</script>

<template>
  <div class="first-tab-step">
    <h1 class="onb-title first-tab-step__title">
      What would you like to see first?
    </h1>

    <div
      v-for="group in GROUPS"
      :key="group.value"
      class="first-tab-step__group"
    >
      <CdxRadio
        v-model="choice"
        class="first-tab-step__radio"
        name="first-tab"
        :input-value="group.value"
      >
        <span class="onb-body-emphasized">{{ group.label }}</span>
      </CdxRadio>

      <div
        class="first-tab-step__slider"
        @click="choice = group.value"
      >
        <article
          v-for="card in group.cards"
          :key="card.title"
          class="mini-card"
        >
          <div
            class="mini-card__thumb"
            :class="{ 'mini-card__thumb--tinted': card.tinted }"
          >
            <img
              :src="card.image"
              alt=""
            >
            <span
              v-if="card.badge"
              class="mini-card__badge"
              :class="`mini-card__badge--${card.badge.tone}`"
            >{{ card.badge.label }}</span>
          </div>
          <div class="mini-card__text">
            <p class="onb-card-title mini-card__title">
              {{ card.title }}
            </p>
            <p class="onb-card-text mini-card__description">
              {{ card.description }}
            </p>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<style scoped>
.first-tab-step {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-top: 32px;
  color: var(--color-base);
}

.first-tab-step__title {
  padding: 8px 16px;
}

.first-tab-step__group {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px 0 24px 24px;
}

.first-tab-step__radio {
  margin: 0;
}

.first-tab-step__slider {
  display: flex;
  gap: 16px;
  padding-right: 16px;
  overflow-x: auto;
  scrollbar-width: none;
  cursor: pointer;
}

.mini-card {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 183px;
  height: 229px;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--background-color-interactive);
  border-radius: 16px;
  background-color: var(--background-color-base);
}

.mini-card__thumb {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 8px 8px 0 0;
}

.mini-card__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mini-card__thumb--tinted img {
  height: 185.59%;
  object-fit: fill;
}

.mini-card__thumb--tinted::after {
  content: '';
  position: absolute;
  inset: 0;
  background-color: rgba(27, 78, 96, 0.2);
}

.mini-card__badge {
  position: absolute;
  z-index: 1;
  bottom: 8px;
  left: 8px;
  padding: 4px 12px;
  border-radius: 8px;
  color: var(--background-color-interactive-subtle);
  font-family: var(--font-family-system-sans, var(--font-family-base));
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}

.mini-card__badge--progressive {
  background-color: var(--color-progressive);
}

.mini-card__badge--success {
  background-color: var(--color-success);
}

.mini-card__badge--dark {
  background-color: var(--background-color-progressive--active);
}

.mini-card__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 118px;
  box-sizing: border-box;
  padding: 16px;
}

.mini-card__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-card__description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-subtle);
  white-space: pre-line;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
</style>
