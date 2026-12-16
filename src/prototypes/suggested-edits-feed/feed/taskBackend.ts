/**
 * Stage 2 of the feed: SearchTaskBackend of the PoC. One `pageid:` search for each task type
 * and each chunk of candidate pages (SearchTaskSuggester::suggestOnPages()).
 */

import type { FeedTaskType } from './taskTypes'
import type { WikiApi } from './wikiApi'

export interface FoundTask {
  pageId: number
  title: string
  taskTypeId: string
}

export interface TaskSearchResult {
  /** At most one task for each page. */
  tasks: FoundTask[]
  searchCount: number
  chunkCount: number
  pageIdsPerChunk: number
}

/** PageIdFeature::MAX_VALUES in CirrusSearch. The PoC uses this as its chunk size. */
const MAX_PAGE_IDS_PER_SEARCH = 1000

/**
 * QueryStringRegexParser::QUERY_LEN_HARD_LIMIT in CirrusSearch. Each search query must be
 * shorter, keywords included, so long page IDs give smaller chunks.
 */
const MAX_SEARCH_QUERY_LENGTH = 4096

/** `srlimit` maximum without apihighlimits. A smaller chunk gives all its tasks in one request. */
const MAX_SEARCH_RESULTS_PER_REQUEST = 500

/** Split the page IDs so that the longest query of all task types stays below the length limit. */
export function chunkPageIds(pageIds: number[], taskTypes: FeedTaskType[]): number[][] {
  const longestSearchTermLength = Math.max(
    0,
    ...taskTypes.map((taskType) => taskType.searchTerm.length),
  )
  const lengthBudget = MAX_SEARCH_QUERY_LENGTH - longestSearchTermLength - ' pageid:'.length
  const maxPageIdsPerChunk = Math.min(MAX_PAGE_IDS_PER_SEARCH, MAX_SEARCH_RESULTS_PER_REQUEST)
  const chunks: number[][] = []
  let pageIdChunk: number[] = []
  // The length of the pipe-separated IDs of the chunk. Each ID adds a pipe, except the first.
  let chunkLength = -1
  for (const pageId of pageIds) {
    const pageIdLength = String(pageId).length
    if (pageIdChunk.length >= maxPageIdsPerChunk || chunkLength + 1 + pageIdLength > lengthBudget) {
      chunks.push(pageIdChunk)
      pageIdChunk = []
      chunkLength = -1
    }
    chunkLength += 1 + pageIdLength
    pageIdChunk.push(pageId)
  }
  if (pageIdChunk.length) chunks.push(pageIdChunk)
  return chunks
}

/**
 * Find the tasks of the given task types on the given pages. When a page has tasks of more
 * than one type, the task type that comes first in the configuration wins
 * (SearchTaskSuggester::deduplicateSuggestions()).
 */
export async function findTasks(
  api: WikiApi,
  taskTypes: FeedTaskType[],
  pageIds: number[],
): Promise<TaskSearchResult> {
  const chunks = chunkPageIds(pageIds, taskTypes)
  const searches = chunks.flatMap((pageIdChunk) =>
    taskTypes.map(async (taskType) => {
      const response = await api.get({
        list: 'search',
        srsearch: `${taskType.searchTerm} pageid:${pageIdChunk.join('|')}`,
        srnamespace: '0',
        srlimit: String(pageIdChunk.length),
        srsort: 'random',
        srprop: '',
        srinfo: '',
      })
      return (response.query?.search ?? []).map(
        (match: { title: string; pageid: number }): FoundTask => ({
          pageId: match.pageid,
          title: match.title,
          taskTypeId: taskType.id,
        }),
      )
    }),
  )
  const foundTasks = (await Promise.all(searches)).flat()

  const taskTypePositions = new Map(taskTypes.map((taskType, position) => [taskType.id, position]))
  const tasksByPageId = new Map<number, FoundTask>()
  for (const task of foundTasks) {
    const knownTask = tasksByPageId.get(task.pageId)
    if (
      !knownTask ||
      taskTypePositions.get(task.taskTypeId)! < taskTypePositions.get(knownTask.taskTypeId)!
    ) {
      tasksByPageId.set(task.pageId, task)
    }
  }
  return {
    tasks: [...tasksByPageId.values()],
    searchCount: searches.length,
    chunkCount: chunks.length,
    pageIdsPerChunk: chunks[0]?.length ?? 0,
  }
}
