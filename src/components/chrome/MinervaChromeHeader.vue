<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconExpand } from '@wikimedia/codex-icons'

import { resolveHeaderIcon } from '@/components/header/headerIcons'
import type { HeaderItem } from '@/components/header/headerItems'
import MobileSearchOverlay from '@/components/search/MobileSearchOverlay.vue'
import { minervaDefaultRight } from './minervaHeaderDefaults'
import { useConfig } from '@/composables/useConfig'
import { useWordmarkMainPageLink } from '@/composables/useWordmarkMainPageLink'
import { globalTheme } from '@/theme'
import type { Theme } from '@/theme'

export type MinervaHeaderItem = HeaderItem

const WIKIPEDIA_WORDMARK_EN =
  'https://en.wikipedia.org/static/images/mobile/copyright/wikipedia-wordmark-en-25.svg'

const MAX_FLANK_ITEMS = 4

const DEFAULT_LEFT: HeaderItem[] = [{ type: 'button', icon: 'menu', label: 'Main menu' }]

/** Default search opens Minerva's full-screen overlay unless `right` overrides it. */
const searchOpen = ref(false)

function withDefaultSearchHandler(items: HeaderItem[]): HeaderItem[] {
  return items.map((item) =>
    item.type === 'button' && item.icon === 'search' && !item.onClick
      ? { ...item, onClick: () => (searchOpen.value = true) }
      : item,
  )
}

interface Props {
  theme?: Theme
  left?: HeaderItem[]
  middle?: HeaderItem[]
  right?: HeaderItem[]
  /** Wordmark image URL when **`middle`** is omitted. */
  wordmarkSrc?: string
  /** Minerva wordmark; defaults to **`wordmarkSrc`** then EN constant. */
  mobileWordmarkSrc?: string
  /** When true, default wordmark links to the Main Page. */
  prototypingSettings?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  theme: undefined,
  left: undefined,
  middle: undefined,
  right: undefined,
  wordmarkSrc: undefined,
  mobileWordmarkSrc: undefined,
  prototypingSettings: true,
})

const effectiveTheme = computed<Theme>(() => props.theme ?? globalTheme.value)
const { user } = useConfig()
const isLoggedOut = computed(() => user.value === 'logged-out')
const wordmarkMainPageLink = useWordmarkMainPageLink()

const wordmarkResolved = computed(
  () => props.mobileWordmarkSrc ?? props.wordmarkSrc ?? WIKIPEDIA_WORDMARK_EN,
)

function clampFlank(items: HeaderItem[], side: 'left' | 'right'): HeaderItem[] {
  if (items.length <= MAX_FLANK_ITEMS) return items
  if (import.meta.env.DEV) {
    console.warn(`[MinervaChromeHeader] ${side} exceeds ${MAX_FLANK_ITEMS} items; truncating.`)
  }
  return items.slice(0, MAX_FLANK_ITEMS)
}

const effectiveLeft = computed(() => clampFlank(props.left ?? DEFAULT_LEFT, 'left'))
const effectiveRight = computed(() =>
  clampFlank(
    withDefaultSearchHandler(props.right ?? minervaDefaultRight(isLoggedOut.value)),
    'right',
  ),
)
const effectiveMiddle = computed(() => props.middle ?? [])

const useDefaultWordmark = computed(() => props.middle === undefined)

const hasLeft = computed(() => effectiveLeft.value.length > 0)
const hasRight = computed(() => effectiveRight.value.length > 0)

const showMiddle = computed(() => {
  if (!hasLeft.value || !hasRight.value) return false
  if (useDefaultWordmark.value) return true
  return effectiveMiddle.value.length > 0
})

if (import.meta.env.DEV) {
  watch(
    () => [props.middle?.length ?? 0, hasLeft.value, hasRight.value] as const,
    ([middleCount, left, right]) => {
      if (middleCount > 0 && !(left && right)) {
        console.warn(
          '[MinervaChromeHeader] middle is ignored unless both left and right are present.',
        )
      }
    },
    { immediate: true },
  )
}

function isExternalHref(href: string): boolean {
  return href.startsWith('http://') || href.startsWith('https://')
}
</script>

<template>
  <header class="minerva-chrome-header" data-skin="mobile" :data-theme="effectiveTheme">
    <nav class="minerva-chrome-header__nav" aria-label="Site">
      <div v-if="hasLeft" class="minerva-chrome-header__left">
        <template v-for="(item, index) in effectiveLeft" :key="`left-${index}`">
          <component
            v-if="item.type === 'component'"
            :is="item.component"
            class="minerva-chrome-header__region-component"
          />
          <RouterLink
            v-else-if="item.type === 'link' && item.href && !isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :to="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </RouterLink>
          <a
            v-else-if="item.type === 'link' && item.href && isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :href="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </a>
          <CdxButton
            v-else-if="item.type === 'button'"
            weight="quiet"
            size="large"
            :aria-label="item.label"
            @click="item.onClick?.()"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </CdxButton>
        </template>
      </div>

      <div v-if="showMiddle" class="minerva-chrome-header__middle">
        <component
          :is="props.prototypingSettings ? RouterLink : 'span'"
          v-if="useDefaultWordmark"
          class="minerva-chrome-header__brand"
          v-bind="
            props.prototypingSettings
              ? { to: wordmarkMainPageLink, 'aria-label': 'Visit the main page' }
              : {}
          "
        >
          <img
            class="minerva-chrome-header__wordmark-img"
            :src="wordmarkResolved"
            alt="Wikipedia"
          />
        </component>
        <template v-else v-for="(item, index) in effectiveMiddle" :key="`middle-${index}`">
          <component
            v-if="item.type === 'component'"
            :is="item.component"
            class="minerva-chrome-header__region-component"
          />
          <RouterLink
            v-else-if="item.type === 'link' && item.href && !isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :to="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </RouterLink>
          <a
            v-else-if="item.type === 'link' && item.href && isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :href="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </a>
          <CdxButton
            v-else-if="item.type === 'button'"
            weight="quiet"
            size="large"
            :aria-label="item.label"
            @click="item.onClick?.()"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </CdxButton>
        </template>
      </div>

      <div v-if="hasRight" class="minerva-chrome-header__right">
        <template v-for="(item, index) in effectiveRight" :key="`right-${index}`">
          <component
            v-if="item.type === 'component'"
            :is="item.component"
            class="minerva-chrome-header__region-component"
          />
          <RouterLink
            v-else-if="item.type === 'link' && item.href && !isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :to="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </RouterLink>
          <a
            v-else-if="item.type === 'link' && item.href && isExternalHref(item.href)"
            class="minerva-chrome-header__link"
            :href="item.href"
            :aria-label="item.label"
          >
            <CdxIcon :icon="resolveHeaderIcon(item.icon)!" />
          </a>
          <CdxButton
            v-else-if="item.type === 'button'"
            :class="{
              'minerva-chrome-header__user-menu-button':
                isLoggedOut && item.icon === 'user-avatar-outline',
            }"
            weight="quiet"
            size="large"
            :aria-label="item.label"
            @click="item.onClick?.()"
          >
            <CdxIcon
              :icon="resolveHeaderIcon(item.icon)!"
              :size="item.icon === 'user-avatar-outline' ? 'medium' : undefined"
            />
            <!-- Logged out, production's user menu is a dropdown: avatar + chevron. -->
            <CdxIcon
              v-if="isLoggedOut && item.icon === 'user-avatar-outline'"
              :icon="cdxIconExpand"
              size="x-small"
            />
          </CdxButton>
        </template>
      </div>
    </nav>
  </header>

  <MobileSearchOverlay v-if="searchOpen" :theme="effectiveTheme" @close="searchOpen = false" />
</template>

<style scoped>
.minerva-chrome-header {
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.minerva-chrome-header__nav {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  min-height: 3.375em;
  padding: 0 var(--spacing-50, 8px) 0 var(--spacing-25, 4px);
  background-color: var(--background-color-interactive, #eaecf0);
  box-shadow: inset 0 -1px 3px 0 rgba(0, 0, 0, 0.08);
}

.minerva-chrome-header__left {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.minerva-chrome-header__left :deep(.prototype-chrome-menu-popover) {
  flex-shrink: 0;
}

.minerva-chrome-header__middle {
  flex: 0 1 auto;
  max-width: fit-content;
  min-width: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.minerva-chrome-header__brand {
  text-decoration: none;
  color: inherit;
}

.minerva-chrome-header__brand:hover {
  text-decoration: none;
  color: inherit;
}

.minerva-chrome-header__wordmark-img {
  display: block;
  height: 21px;
  width: auto;
  opacity: 0.67;
}

.minerva-chrome-header[data-theme='dark'] .minerva-chrome-header__wordmark-img {
  opacity: 0;
}

.minerva-chrome-header__right {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  margin-inline-start: auto;
}

/* Equal square touch targets — no gap between adjacent icon buttons/links. */
.minerva-chrome-header__right :deep(.cdx-button) {
  box-sizing: border-box;
  flex-shrink: 0;
  width: var(--size-icon-large, 40px);
  min-width: var(--size-icon-large, 40px);
  max-width: var(--size-icon-large, 40px);
  height: var(--size-icon-large, 40px);
  min-height: var(--size-icon-large, 40px);
  padding: 0;
  color: var(--color-subtle, #54595d);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* Logged-out user menu (avatar + chevron) is wider than the square icon buttons. */
.minerva-chrome-header__right :deep(.cdx-button.minerva-chrome-header__user-menu-button) {
  width: auto;
  max-width: none;
  gap: var(--spacing-12, 2px);
  padding: 0 var(--spacing-25, 4px);
}

.minerva-chrome-header__left :deep(.cdx-button) {
  box-sizing: border-box;
  flex-shrink: 0;
  width: var(--size-icon-large, 40px);
  min-width: var(--size-icon-large, 40px);
  max-width: var(--size-icon-large, 40px);
  height: var(--size-icon-large, 40px);
  min-height: var(--size-icon-large, 40px);
  padding: 0;
  color: var(--color-subtle, #54595d);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.minerva-chrome-header__link {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--size-icon-large, 40px);
  height: var(--size-icon-large, 40px);
  color: var(--color-subtle, #54595d);
  text-decoration: none;
}

.minerva-chrome-header__link:visited,
.minerva-chrome-header__link:hover {
  color: var(--color-subtle, #54595d);
  text-decoration: none;
}
</style>
