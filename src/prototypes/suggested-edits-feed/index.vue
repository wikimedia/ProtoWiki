<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CdxAccordion,
  CdxButton,
  CdxCard,
  CdxCheckbox,
  CdxField,
  CdxIcon,
  CdxInfoChip,
  CdxMessage,
  CdxProgressBar,
  CdxTab,
  CdxTabs,
  CdxTextArea,
  CdxTextInput,
} from '@wikimedia/codex'
import { cdxIconReload } from '@wikimedia/codex-icons'

import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import SpecialPageWrapper from '@/components/SpecialPageWrapper.vue'
import { useConfig } from '@/composables/useConfig'
import {
  normalizeLang,
  normalizeWikiUsername,
  wikimediaApiFetchHeaders,
  wikiHostFromLang,
} from '@/config'

import FeedDiagnostics from './FeedDiagnostics.vue'
import InterestsLookup from './InterestsLookup.vue'
import {
  blendTasks,
  createRandom,
  DEFAULT_BLEND_BRACKETS,
  getShares,
  type BlendBracket,
} from './feed/blend'
import { getOriginKey, type FeedSourcesConfig, type TaskOrigin } from './feed/candidates'
import {
  DEFAULT_SIMILAR_ARTICLES_PER_SEED,
  DEFAULT_SOURCES_CONFIG,
  fetchPageDetails,
  runFeed,
  type FeedRun,
  type PageDetails,
} from './feed/feed'
import { loadTaskTypes, type FeedTaskType } from './feed/taskTypes'
import { WikiApi } from './feed/wikiApi'

definePage({
  meta: {
    title: 'Suggested Edits feed with user contributions',
    description: 'A prototype demonstrating the approach outlined in T445268#12640870',
    platform: 'web',
  },
})

const PAGE_SIZE = 15
const API_PURPOSE = 'suggested-edits-feed'

const route = useRoute()
const router = useRouter()
const { realUsername, realLang } = useConfig()

function readQuery(key: string): string | undefined {
  const value = route.query[key]
  return typeof value === 'string' && value.length ? value : undefined
}

function newShuffleSeed(): number {
  return Math.floor(Math.random() * 1_000_000)
}

const defaultSourcesText = JSON.stringify(DEFAULT_SOURCES_CONFIG, null, 2)
const defaultBlendText = JSON.stringify(DEFAULT_BLEND_BRACKETS, null, 2)

/** The URL holds JSON without spaces. The form shows it indented. */
function readJsonQuery(key: string, defaultText: string): string {
  const queryValue = readQuery(key)
  if (!queryValue) return defaultText
  try {
    return JSON.stringify(JSON.parse(queryValue), null, 2)
  } catch {
    return queryValue
  }
}

// Form state. The URL holds it, so that a link reproduces a run.
const wikiLang = ref(readQuery('wiki') ?? realLang.value ?? 'en')
const username = ref(readQuery('user') ?? realUsername.value ?? '')
const interests = ref<string[]>(readQuery('interests')?.split('|') ?? [])
const selectedTaskTypeIds = ref<string[]>(readQuery('tasktypes')?.split('|') ?? [])
const sourcesText = ref(readJsonQuery('sources', defaultSourcesText))
const blendText = ref(readJsonQuery('blend', defaultBlendText))
const similarArticlesPerSeedText = ref(
  readQuery('similar') ?? String(DEFAULT_SIMILAR_ARTICLES_PER_SEED),
)
const editCountOverrideText = ref(readQuery('editcount') ?? '')
const shuffleSeed = ref(Number(readQuery('shuffle')) || newShuffleSeed())

// Task types of the selected wiki.
const availableTaskTypes = ref<FeedTaskType[]>([])
const taskTypesError = ref<string | null>(null)
const taskTypesLoading = ref(false)
let taskTypesAbortController: AbortController | null = null

async function refreshTaskTypes(): Promise<void> {
  taskTypesAbortController?.abort()
  taskTypesAbortController = new AbortController()
  const api = new WikiApi(
    wikiHostFromLang(wikiLang.value),
    wikimediaApiFetchHeaders(API_PURPOSE),
    taskTypesAbortController.signal,
  )
  taskTypesLoading.value = true
  taskTypesError.value = null
  try {
    const loadedTaskTypes = await loadTaskTypes(api)
    const previousSelection = new Set(selectedTaskTypeIds.value)
    availableTaskTypes.value = loadedTaskTypes
    const keptSelection = loadedTaskTypes.filter((taskType) => previousSelection.has(taskType.id))
    selectedTaskTypeIds.value = (keptSelection.length ? keptSelection : loadedTaskTypes).map(
      (taskType) => taskType.id,
    )
    if (!loadedTaskTypes.length)
      taskTypesError.value = 'This wiki has no suggested edits task types.'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    availableTaskTypes.value = []
    taskTypesError.value = `Could not load the task types: ${error instanceof Error ? error.message : error}`
  } finally {
    taskTypesLoading.value = false
  }
}

let wikiDebounceTimer: ReturnType<typeof setTimeout> | undefined
watch(wikiLang, () => {
  clearTimeout(wikiDebounceTimer)
  wikiDebounceTimer = setTimeout(refreshTaskTypes, 400)
})

// Parsed configuration.
function parseJson<Parsed>(text: string): { value: Parsed | null; error: string | null } {
  try {
    return { value: JSON.parse(text) as Parsed, error: null }
  } catch (error) {
    return { value: null, error: error instanceof Error ? error.message : String(error) }
  }
}

const parsedSources = computed(() => parseJson<FeedSourcesConfig>(sourcesText.value))
const parsedBlend = computed(() => parseJson<BlendBracket[]>(blendText.value))
const similarArticlesPerSeed = computed(() => Number.parseInt(similarArticlesPerSeedText.value, 10))
const editCountOverride = computed(() =>
  editCountOverrideText.value.trim() === ''
    ? null
    : Number.parseInt(editCountOverrideText.value, 10),
)

const selectedTaskTypes = computed(() =>
  availableTaskTypes.value.filter((taskType) => selectedTaskTypeIds.value.includes(taskType.id)),
)

const formError = computed(() => {
  if (parsedSources.value.error) return 'The article sources are not valid JSON.'
  if (parsedBlend.value.error) return 'The blend shares are not valid JSON.'
  if (!(similarArticlesPerSeed.value > 0))
    return 'Similar articles per seed must be a positive number.'
  if (!selectedTaskTypes.value.length) return 'Select at least one task type.'
  if (!username.value.trim() && !interests.value.length)
    return 'Enter a username, interests, or both.'
  return null
})

// The run: stages 1 and 2.
const feedRun = ref<FeedRun | null>(null)
const feedRunTaskTypes = ref<FeedTaskType[]>([])
const feedWikiHost = ref('')
const runError = ref<string | null>(null)
const running = ref(false)
let runAbortController: AbortController | null = null

function syncQuery(): void {
  const query: Record<string, string> = {
    wiki: normalizeLang(wikiLang.value),
    shuffle: String(shuffleSeed.value),
  }
  if (username.value.trim()) query.user = normalizeWikiUsername(username.value)
  if (interests.value.length) query.interests = interests.value.join('|')
  if (selectedTaskTypes.value.length !== availableTaskTypes.value.length) {
    query.tasktypes = selectedTaskTypeIds.value.join('|')
  }
  if (sourcesText.value !== defaultSourcesText)
    query.sources = JSON.stringify(parsedSources.value.value)
  if (blendText.value !== defaultBlendText) query.blend = JSON.stringify(parsedBlend.value.value)
  if (similarArticlesPerSeed.value !== DEFAULT_SIMILAR_ARTICLES_PER_SEED) {
    query.similar = String(similarArticlesPerSeed.value)
  }
  if (editCountOverride.value !== null) query.editcount = String(editCountOverride.value)
  router.replace({ query })
}

async function run(): Promise<void> {
  if (formError.value) return
  runAbortController?.abort()
  runAbortController = new AbortController()
  const api = new WikiApi(
    wikiHostFromLang(wikiLang.value),
    wikimediaApiFetchHeaders(API_PURPOSE),
    runAbortController.signal,
  )
  running.value = true
  runError.value = null
  syncQuery()
  try {
    const runTaskTypes = selectedTaskTypes.value
    const completedRun = await runFeed(api, {
      username: normalizeWikiUsername(username.value),
      interests: interests.value,
      taskTypes: runTaskTypes,
      sourcesConfig: parsedSources.value.value!,
      similarArticlesPerSeed: similarArticlesPerSeed.value,
    })
    feedRunTaskTypes.value = runTaskTypes
    feedWikiHost.value = api.host
    pageDetailsByPageId.value = new Map()
    visibleTaskCount.value = PAGE_SIZE
    feedRun.value = completedRun
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    feedRun.value = null
    runError.value = error instanceof Error ? error.message : String(error)
  } finally {
    running.value = false
  }
}

// Stage 3: the blend runs in the page, so a change of the shares needs no new requests.
const effectiveEditCount = computed(
  () => editCountOverride.value ?? feedRun.value?.user.editCount ?? 0,
)
const shares = computed(() => getShares(parsedBlend.value.value ?? [], effectiveEditCount.value))
const blendedTasks = computed(() => {
  if (!feedRun.value) return []
  return blendTasks(
    feedRun.value.tasks,
    shares.value,
    feedRun.value.tasks.length,
    createRandom(shuffleSeed.value),
  )
})
const visibleTaskCount = ref(PAGE_SIZE)
const visibleTasks = computed(() => blendedTasks.value.slice(0, visibleTaskCount.value))

function reshuffle(): void {
  shuffleSeed.value = newShuffleSeed()
  syncQuery()
}

// Card details for the shown tasks.
const pageDetailsByPageId = ref(new Map<number, PageDetails>())

watch(visibleTasks, async (tasks) => {
  const missingPageIds = tasks
    .map((task) => task.pageId)
    .filter((pageId) => !pageDetailsByPageId.value.has(pageId))
  if (!missingPageIds.length || !feedWikiHost.value) return
  const api = new WikiApi(feedWikiHost.value, wikimediaApiFetchHeaders(API_PURPOSE))
  try {
    const loadedDetails = await fetchPageDetails(api, missingPageIds)
    pageDetailsByPageId.value = new Map([...pageDetailsByPageId.value, ...loadedDetails])
  } catch {
    // Cards without details still show the title and the task.
  }
})

const taskTypeLabels = computed(
  () => new Map(feedRunTaskTypes.value.map((taskType) => [taskType.id, taskType.label])),
)

function describeOrigin(origin: TaskOrigin): string {
  switch (getOriginKey(origin)) {
    case 'interests:seed':
      return `Similar to your interest “${origin.seed}”`
    case 'interests:direct':
      return 'One of your interests'
    case 'edits:seed':
      return `Similar to “${origin.seed}”, which you edited`
    case 'edits:direct':
      return 'You edited this article'
    default:
      return getOriginKey(origin)
  }
}

function articleUrl(title: string): string {
  return `https://${feedWikiHost.value}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
}

const summary = computed(() => {
  if (!feedRun.value) return ''
  const user = feedRun.value.user
  const userText = username.value.trim()
    ? user.exists
      ? `${normalizeWikiUsername(username.value)} has ${user.editCount.toLocaleString()} edits`
      : `There is no user “${normalizeWikiUsername(username.value)}” on this wiki`
    : 'No user'
  const overrideText =
    editCountOverride.value !== null ? ` (the blend uses ${editCountOverride.value})` : ''
  const shareText = Object.entries(shares.value)
    .map(([originKey, share]) => `${originKey} ${Math.round(share * 100)} %`)
    .join(', ')
  return `${userText}${overrideText}. Shares: ${shareText || 'none'}.`
})

const activeTab = ref('feed')

onMounted(async () => {
  await refreshTaskTypes()
  if (readQuery('user') || readQuery('interests')) await run()
})
</script>

<template>
  <ChromeWrapper :last-edited-notice="false">
    <SpecialPageWrapper title="Suggested edits feed">
      <div class="se-feed">
        <form class="se-feed__form" @submit.prevent="run">
          <CdxField>
            <template #label>Wiki</template>
            <template #description>Wikipedia language code, for example “en” or “test”</template>
            <CdxTextInput v-model="wikiLang" />
          </CdxField>

          <CdxField>
            <template #label>Username</template>
            <template #description>Source of the recent edits and of the edit count</template>
            <CdxTextInput v-model="username" clearable />
          </CdxField>

          <CdxField>
            <template #label>Interests</template>
            <template #description>Articles, like the interests that a newcomer selects</template>
            <InterestsLookup v-model="interests" :wiki-lang="wikiLang" />
          </CdxField>

          <CdxField
            is-fieldset
            :status="taskTypesError ? 'error' : 'default'"
            :messages="{ error: taskTypesError ?? '' }"
          >
            <template #label>Task types</template>
            <template #description>The task type choice of a real user is private</template>
            <CdxProgressBar v-if="taskTypesLoading" inline aria-label="Loading task types" />
            <CdxCheckbox
              v-for="taskType in availableTaskTypes"
              :key="taskType.id"
              v-model="selectedTaskTypeIds"
              :input-value="taskType.id"
            >
              {{ taskType.label }}
            </CdxCheckbox>
          </CdxField>

          <CdxAccordion>
            <template #title>Feed configuration</template>
            <template #description>The configuration variables of the PoC</template>
            <div class="se-feed__configuration">
              <CdxField
                :status="parsedSources.error ? 'error' : 'default'"
                :messages="{ error: parsedSources.error ?? '' }"
              >
                <template #label>Article sources</template>
                <template #description>GENewcomerTasksFeedSources</template>
                <CdxTextArea v-model="sourcesText" :rows="8" class="se-feed__json" />
              </CdxField>
              <CdxField>
                <template #label>Similar articles per seed</template>
                <template #description
                  >GENewcomerTasksFeedSimilarArticlesPerSeed (at most 500 here)</template
                >
                <CdxTextInput v-model="similarArticlesPerSeedText" input-type="number" />
              </CdxField>
              <CdxField
                :status="parsedBlend.error ? 'error' : 'default'"
                :messages="{ error: parsedBlend.error ?? '' }"
              >
                <template #label>Blend shares</template>
                <template #description>GENewcomerTasksFeedBlendShares</template>
                <CdxTextArea v-model="blendText" :rows="12" class="se-feed__json" />
              </CdxField>
              <CdxField>
                <template #label>Edit count for the blend</template>
                <template #description>Empty: the real edit count of the user</template>
                <CdxTextInput v-model="editCountOverrideText" input-type="number" clearable />
              </CdxField>
            </div>
          </CdxAccordion>

          <CdxMessage v-if="formError" type="warning" inline>{{ formError }}</CdxMessage>
          <CdxButton
            type="submit"
            action="progressive"
            weight="primary"
            :disabled="Boolean(formError) || running"
          >
            {{ running ? 'Loading…' : 'Show the feed' }}
          </CdxButton>
        </form>

        <section class="se-feed__results" aria-live="polite">
          <CdxProgressBar v-if="running" aria-label="Loading the feed" />
          <CdxMessage v-if="runError" type="error">{{ runError }}</CdxMessage>

          <template v-if="feedRun && !running">
            <p class="se-feed__summary">{{ summary }}</p>
            <CdxMessage v-if="!feedRun.candidateCount" type="notice">
              No candidate articles. Production falls back to tasks from the whole wiki here.
            </CdxMessage>

            <CdxTabs v-model:active="activeTab">
              <CdxTab name="feed" :label="`Feed (${blendedTasks.length})`">
                <div class="se-feed__toolbar">
                  <CdxButton weight="quiet" :disabled="!blendedTasks.length" @click="reshuffle">
                    <CdxIcon :icon="cdxIconReload" />
                    Shuffle again
                  </CdxButton>
                </div>
                <ol class="se-feed__list">
                  <li v-for="task in visibleTasks" :key="task.pageId">
                    <CdxCard
                      :url="articleUrl(task.title)"
                      :thumbnail="
                        pageDetailsByPageId.get(task.pageId)?.thumbnailUrl
                          ? { url: pageDetailsByPageId.get(task.pageId)!.thumbnailUrl! }
                          : null
                      "
                      force-thumbnail
                      :class="{
                        'se-feed__card--protected': pageDetailsByPageId.get(task.pageId)
                          ?.isEditProtected,
                      }"
                    >
                      <template #title>{{ task.title }}</template>
                      <template #description>{{
                        pageDetailsByPageId.get(task.pageId)?.description
                      }}</template>
                      <template #supporting-text>
                        <span class="se-feed__card-meta">
                          <CdxInfoChip>{{
                            taskTypeLabels.get(task.taskTypeId) ?? task.taskTypeId
                          }}</CdxInfoChip>
                          <CdxInfoChip
                            v-if="pageDetailsByPageId.get(task.pageId)?.isEditProtected"
                            status="warning"
                          >
                            Protected: the API removes this task
                          </CdxInfoChip>
                          <span>{{ describeOrigin(task.origin) }}</span>
                        </span>
                      </template>
                    </CdxCard>
                  </li>
                </ol>
                <CdxButton
                  v-if="visibleTaskCount < blendedTasks.length"
                  class="se-feed__more"
                  @click="visibleTaskCount += PAGE_SIZE"
                >
                  Show more
                </CdxButton>
              </CdxTab>
              <CdxTab name="diagnostics" label="Diagnostics">
                <FeedDiagnostics
                  :feed-run="feedRun"
                  :task-types="feedRunTaskTypes"
                  :shares="shares"
                  :visible-tasks="visibleTasks"
                  :wiki-host="feedWikiHost"
                />
              </CdxTab>
            </CdxTabs>
          </template>
        </section>
      </div>
    </SpecialPageWrapper>
  </ChromeWrapper>
</template>

<style scoped>
.se-feed {
  display: grid;
  grid-template-columns: minmax(16rem, 22rem) minmax(0, 1fr);
  gap: var(--spacing-200);
  align-items: start;
}

@media (max-width: 720px) {
  .se-feed {
    grid-template-columns: minmax(0, 1fr);
  }
}

.se-feed__form {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100);
}

.se-feed__form :deep(.cdx-field) {
  margin-top: 0;
}

.se-feed__configuration {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100);
}

.se-feed__json :deep(textarea) {
  font-family: var(--font-family-monospace);
  font-size: var(--font-size-small);
}

.se-feed__results {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100);
  min-width: 0;
}

.se-feed__summary {
  margin: 0;
}

.se-feed__toolbar {
  display: flex;
  justify-content: flex-end;
  margin: var(--spacing-50) 0;
}

.se-feed__list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50);
  margin: 0;
  padding: 0;
  list-style: none;
}

.se-feed__card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-50);
}

.se-feed__card--protected {
  opacity: var(--opacity-medium);
}

.se-feed__more {
  align-self: flex-start;
  margin-top: var(--spacing-100);
}
</style>
