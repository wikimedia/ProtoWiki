<script setup lang="ts">
/**
 * "What are you interested in?" — search, scrollable topic chips, and a
 * two-column grid of article cards. Chips and cards toggle on tap.
 */
import { computed, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconAdd, cdxIconCheck, cdxIconSearch } from '@wikimedia/codex-icons'

import elephant from './assets/interest-elephant.jpg'
import football from './assets/interest-football.jpg'
import guernica from './assets/interest-guernica.jpg'
import matterhorn from './assets/interest-matterhorn.jpg'
import ballet from './assets/interest-media5.jpg'
import postmodern from './assets/interest-postmodern.jpg'

interface InterestCard {
  id: string
  title: string
  description?: string
  image?: string
}

const TOPICS = [
  'Architecture',
  'Art',
  'Comics and anime',
  'Entertainment',
  'Fashion',
  'Literature',
  'Music',
  'Performing arts',
  'Sports',
  'TV and film',
  'Video games',
  'Biography (all)',
  'Business and economics',
  'Education',
  'Food and drink',
  'History',
  'Military and warfare',
  'Philosophy and religion',
  'Politics and government',
  'Society',
  'Transportation',
  'Biology',
  'Chemistry',
  'Computers and internet',
  'Earth and environment',
  'Engineering',
  'General science',
  'Mathematics',
  'Medicine and health',
  'Physics',
  'Technology',
  'Africa',
  'Asia',
  'Central America',
  'Europe',
  'North America',
  'Oceania',
  'South America',
]

const LEFT_COLUMN: InterestCard[] = [
  { id: 'art', title: 'Art', description: 'Creative work to evoke aesthetic response' },
  { id: 'football', title: 'American football rules', image: football },
  { id: 'ballet', title: "1921 Women's Olympiad", image: ballet },
  {
    id: 'matterhorn',
    title: 'Matterhorn',
    description: 'Mountain in the Swiss and Italian Alps',
    image: matterhorn,
  },
  {
    id: 'dufourspitze',
    title: 'Dufourspitze',
    description: 'Highest mountain in Switzerland',
    image: matterhorn,
  },
]

const RIGHT_COLUMN: InterestCard[] = [
  {
    id: 'guernica',
    title: 'Guernica (Picasso)',
    description: '1937 anti-war painting by Pablo Picasso',
    image: guernica,
  },
  { id: 'elephant', title: 'Elephant', description: 'Largest living land animal', image: elephant },
  {
    id: 'olympic-sports',
    title: 'Olympic sports',
    description:
      'Olympic sports are sports that are contested in the Summer Olympic Games and Winter Olympic Games.',
  },
  {
    id: 'postmodern',
    title: 'Postmodern architecture',
    description: 'Architectural style that emerged in the 1960s',
    image: postmodern,
  },
]

const selectedTopics = ref<Set<string>>(new Set())
const selectedCards = ref<Set<string>>(new Set())

function toggle(set: Set<string>, key: string): void {
  if (set.has(key)) set.delete(key)
  else set.add(key)
}

const selectedCount = computed(() => selectedCards.value.size + selectedTopics.value.size)

function deselectAll(): void {
  selectedCards.value.clear()
  selectedTopics.value.clear()
}
</script>

<template>
  <div class="interests-step">
    <h1 class="interests-step__title">
      What are you interested in?
    </h1>

    <label class="interests-step__search">
      <span class="interests-step__search-icon">
        <CdxIcon :icon="cdxIconSearch" />
      </span>
      <input
        type="search"
        placeholder="Search for an article"
      >
    </label>

    <div
      class="interests-step__topics"
      role="group"
      aria-label="Topics"
    >
      <button
        v-for="topic in TOPICS"
        :key="topic"
        type="button"
        class="interests-step__chip"
        :class="{ 'interests-step__chip--selected': selectedTopics.has(topic) }"
        :aria-pressed="selectedTopics.has(topic)"
        @click="toggle(selectedTopics, topic)"
      >
        <CdxIcon
          :icon="selectedTopics.has(topic) ? cdxIconCheck : cdxIconAdd"
          size="small"
        />
        {{ topic }}
      </button>
    </div>

    <div class="interests-step__grid">
      <div
        v-for="(column, ci) in [LEFT_COLUMN, RIGHT_COLUMN]"
        :key="ci"
        class="interests-step__column"
      >
        <button
          v-for="card in column"
          :key="card.id"
          type="button"
          class="interests-card"
          :class="{ 'interests-card--selected': selectedCards.has(card.id) }"
          :aria-pressed="selectedCards.has(card.id)"
          @click="toggle(selectedCards, card.id)"
        >
          <img
            v-if="card.image"
            class="interests-card__media"
            :src="card.image"
            alt=""
          >
          <span class="interests-card__text">
            <span class="interests-card__title">{{ card.title }}</span>
            <small
              v-if="card.description"
              class="interests-card__description"
            >
              {{ card.description }}
            </small>
          </span>
          <span
            v-if="selectedCards.has(card.id)"
            class="interests-card__check"
          >
            <CdxIcon
              :icon="cdxIconCheck"
              size="small"
            />
          </span>
        </button>
      </div>
    </div>

    <div class="interests-step__status">
      <small v-if="selectedCount === 0">
        Select at least one interest
      </small>
      <template v-else>
        <small>{{ selectedCount }} selected</small>
        <CdxButton
          weight="quiet"
          size="small"
          @click="deselectAll"
        >
          Deselect all
        </CdxButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.interests-step {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  color: var(--color-base);
}

.interests-step__title {
  padding: var(--spacing-250, 40px) var(--spacing-125, 20px) var(--spacing-75, 12px);
  margin: 0;
}

.interests-step__search {
  display: flex;
  align-items: center;
  gap: var(--spacing-25, 4px);
  height: 56px;
  margin: 0 var(--spacing-100, 16px);
  padding: var(--spacing-25, 4px);
  box-sizing: border-box;
  border-radius: 28px;
  background-color: var(--background-color-interactive-subtle);
  cursor: text;
}

.interests-step__search-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  color: var(--color-base);
}

.interests-step__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  color: var(--color-base);
  font: inherit;
  outline: none;
}

.interests-step__search input::placeholder {
  color: var(--color-subtle);
}

.interests-step__topics {
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-50, 8px);
  padding: 14px var(--spacing-100, 16px);
  overflow-x: auto;
  scrollbar-width: none;
}

.interests-step__chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--spacing-50, 8px);
  margin: var(--spacing-50, 8px) 0;
  padding: var(--spacing-25, 4px) var(--spacing-75, 12px);
  border: 1px solid var(--border-color-subtle);
  border-radius: 8px;
  background-color: var(--background-color-interactive-subtle);
  color: var(--color-base);
  /* Codex Small style. */
  font-family: inherit;
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-normal);
  line-height: var(--line-height-small);
  white-space: nowrap;
  cursor: pointer;
}

.interests-step__chip--selected {
  border-color: var(--background-color-progressive-subtle);
  background-color: var(--background-color-progressive-subtle);
  color: var(--color-progressive);
}

.interests-step__chip .cdx-icon {
  color: currentColor;
}

.interests-step__grid {
  display: flex;
  flex: 1;
  gap: var(--spacing-100, 16px);
  min-height: 0;
  padding: var(--spacing-12, 2px) var(--spacing-100, 16px) var(--spacing-100, 16px);
  overflow-y: auto;
}

.interests-step__column {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-100, 16px);
  min-width: 0;
}

.interests-card {
  position: relative;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--border-color-subtle);
  border-radius: 16px;
  font: inherit;
  background-color: var(--background-color-base);
  color: var(--color-base);
  text-align: start;
  cursor: pointer;
}

.interests-card--selected {
  border-color: var(--border-color-progressive, var(--color-progressive));
  background-color: var(--background-color-progressive-subtle);
}

.interests-card__media {
  display: block;
  width: 100%;
  height: 108px;
  border-radius: 16px;
  object-fit: cover;
}

.interests-card__text {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-50, 8px);
}

.interests-card__title {
  /* Codex Body style, bold like CdxCard's title. */
  font-size: var(--font-size-medium);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-medium);
}

.interests-card__description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-subtle);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.interests-card--selected .interests-card__description {
  color: var(--color-progressive);
}

.interests-card__check {
  position: absolute;
  right: var(--spacing-50, 8px);
  bottom: var(--spacing-50, 8px);
  display: flex;
  color: var(--color-progressive);
}

.interests-card__check .cdx-icon {
  color: currentColor;
}

.interests-step__status {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  height: 48px;
  padding: var(--spacing-25, 4px) var(--spacing-100, 16px);
  border-top: 0.5px solid var(--border-color-subtle);
}

.interests-step__status .cdx-button {
  color: var(--color-subtle);
}
</style>
