<script setup lang="ts">
import { computed } from 'vue'
import { CdxAccordion, CdxTable, type TableColumn } from '@wikimedia/codex'

import { getOriginKey } from './feed/candidates'
import { getSeedReportKey, type FeedRun, type FeedTask } from './feed/feed'
import type { FeedTaskType } from './feed/taskTypes'

const props = defineProps<{
  feedRun: FeedRun
  taskTypes: FeedTaskType[]
  shares: Record<string, number>
  visibleTasks: FeedTask[]
  wikiHost: string
}>()

function formatShare(share: number | undefined): string {
  return share === undefined ? '–' : `${Math.round(share * 100)} %`
}

function formatRatio(taskCount: number, articleCount: number): string {
  return articleCount ? `${((taskCount / articleCount) * 100).toFixed(1)} %` : '–'
}

const originRows = computed(() => {
  const visibleCounts: Record<string, number> = {}
  for (const task of props.visibleTasks) {
    const originKey = getOriginKey(task.origin)
    visibleCounts[originKey] = (visibleCounts[originKey] ?? 0) + 1
  }
  const originKeys = new Set([
    ...Object.keys(props.shares),
    ...Object.keys(props.feedRun.candidateCountsByOrigin),
  ])
  return [...originKeys].map((originKey) => {
    const candidateCount = props.feedRun.candidateCountsByOrigin[originKey] ?? 0
    const taskCount = props.feedRun.taskCountsByOrigin[originKey] ?? 0
    return {
      origin: originKey,
      share: formatShare(props.shares[originKey]),
      candidates: candidateCount,
      tasks: taskCount,
      ratio: formatRatio(taskCount, candidateCount),
      visible: visibleCounts[originKey] ?? 0,
    }
  })
})

const seedRows = computed(() =>
  props.feedRun.seedReports.map((report) => {
    const taskCount =
      props.feedRun.taskCountsBySeed[getSeedReportKey(report.sourceId, report.seed)] ?? 0
    return {
      source: report.sourceId,
      seed: report.seed,
      similar: report.skipped ? 'same seed as before' : report.similarCount,
      owned: report.ownedCandidateCount,
      tasks: taskCount,
      ratio: formatRatio(taskCount, report.ownedCandidateCount),
    }
  }),
)

const taskTypeRows = computed(() => {
  const counts: Record<string, number> = {}
  for (const task of props.feedRun.tasks)
    counts[task.taskTypeId] = (counts[task.taskTypeId] ?? 0) + 1
  return props.taskTypes.map((taskType) => ({
    taskType: taskType.label,
    tasks: counts[taskType.id] ?? 0,
    searchTerm: taskType.searchTerm,
  }))
})

const originColumns: TableColumn[] = [
  { id: 'origin', label: 'Origin' },
  { id: 'share', label: 'Share', textAlign: 'number' },
  { id: 'candidates', label: 'Candidate articles', textAlign: 'number' },
  { id: 'tasks', label: 'Tasks', textAlign: 'number' },
  { id: 'ratio', label: 'Articles with a task', textAlign: 'number' },
  { id: 'visible', label: 'In shown feed', textAlign: 'number' },
]

const seedColumns: TableColumn[] = [
  { id: 'source', label: 'Source' },
  { id: 'seed', label: 'Seed' },
  { id: 'similar', label: 'Similar articles', textAlign: 'number' },
  { id: 'owned', label: 'Kept as origin', textAlign: 'number' },
  { id: 'tasks', label: 'Tasks', textAlign: 'number' },
  { id: 'ratio', label: 'p', textAlign: 'number' },
]

const taskTypeColumns: TableColumn[] = [
  { id: 'taskType', label: 'Task type' },
  { id: 'tasks', label: 'Tasks', textAlign: 'number' },
  { id: 'searchTerm', label: 'Search term' },
]
</script>

<template>
  <div class="feed-diagnostics">
    <p class="feed-diagnostics__summary">
      {{ feedRun.requestCount }} API requests in {{ (feedRun.durationMs / 1000).toFixed(1) }} s.
      {{ feedRun.candidateCount }} candidate articles → {{ feedRun.tasks.length }} tasks. Task
      search: {{ feedRun.chunkCount }} chunk(s) of up to {{ feedRun.pageIdsPerChunk }} page IDs ×
      {{ taskTypes.length }} task types = {{ feedRun.taskSearchCount }}
      <code>pageid:</code> searches. Recent edits: {{ feedRun.scannedRevisionCount }} revisions
      read, {{ feedRun.articlesBySource.edits?.length ?? 0 }} articles kept.
    </p>

    <CdxTable caption="Origins" :columns="originColumns" :data="originRows" />

    <CdxTable caption="Seeds" :columns="seedColumns" :data="seedRows">
      <template #item-seed="{ item }">
        <a
          :href="`https://${wikiHost}/wiki/${encodeURIComponent(item.replace(/ /g, '_'))}`"
          target="_blank"
          >{{ item }}</a
        >
      </template>
    </CdxTable>
    <p class="feed-diagnostics__note">
      "Kept as origin": similar articles that no earlier origin had. "p": the share of these
      articles that have at least one task.
    </p>

    <CdxAccordion>
      <template #title>Task types and search terms</template>
      <CdxTable caption="Task types" hide-caption :columns="taskTypeColumns" :data="taskTypeRows">
        <template #item-searchTerm="{ item }">
          <code class="feed-diagnostics__search-term">{{ item }}</code>
        </template>
      </CdxTable>
    </CdxAccordion>

    <CdxAccordion>
      <template #title>Articles of the sources</template>
      <template #description>The articles that the feed used directly or as seeds</template>
      <div v-for="(articles, sourceId) in feedRun.articlesBySource" :key="sourceId">
        <h3 class="feed-diagnostics__source-heading">
          {{ sourceId }} ({{ articles?.length ?? 0 }})
        </h3>
        <p class="feed-diagnostics__article-list">
          {{ articles?.map((article) => article.title).join(' · ') || '–' }}
        </p>
      </div>
    </CdxAccordion>
  </div>
</template>

<style scoped>
.feed-diagnostics {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-150);
}

.feed-diagnostics__summary,
.feed-diagnostics__note,
.feed-diagnostics__article-list {
  margin: 0;
}

.feed-diagnostics__note {
  color: var(--color-subtle);
  font-size: var(--font-size-small);
  line-height: var(--line-height-small);
}

.feed-diagnostics__search-term {
  white-space: normal;
  word-break: break-word;
}

.feed-diagnostics__source-heading {
  margin: var(--spacing-50) 0;
  font-size: var(--font-size-medium);
}
</style>
