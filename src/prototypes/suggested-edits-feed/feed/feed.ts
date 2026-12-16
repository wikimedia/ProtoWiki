/**
 * FeedTaskSuggester of the PoC (T445268, Gerrit change 1379218), with public Action API
 * requests in place of database queries and internal searches:
 * 1. Collect candidate articles from the article sources.
 * 2. Find the tasks on these articles.
 * 3. Blend the tasks by the shares of a blend policy (see blend.ts; the page runs it, so
 *    that a change of the shares does not need new requests).
 */

import {
  getInterestArticles,
  getRecentlyEditedArticles,
  type ArticleSourceId,
  type SourceArticle,
} from './articleSources'
import {
  collectCandidates,
  getOriginKey,
  type FeedSourcesConfig,
  type SeedReport,
  type TaskOrigin,
} from './candidates'
import { findTasks, type FoundTask } from './taskBackend'
import type { FeedTaskType } from './taskTypes'
import { chunkList, type WikiApi } from './wikiApi'

/** The example of GENewcomerTasksFeedSources in the PoC. */
export const DEFAULT_SOURCES_CONFIG: FeedSourcesConfig = {
  interests: { seeds: 10 },
  edits: { seeds: 3, pages: 200 },
}

/** The default of GENewcomerTasksFeedSimilarArticlesPerSeed in the PoC. */
export const DEFAULT_SIMILAR_ARTICLES_PER_SEED = 200

export interface FeedRequest {
  username: string
  interests: string[]
  taskTypes: FeedTaskType[]
  sourcesConfig: FeedSourcesConfig
  similarArticlesPerSeed: number
}

export interface FeedTask extends FoundTask {
  origin: TaskOrigin
}

export interface FeedUser {
  exists: boolean
  editCount: number
}

export interface FeedRun {
  user: FeedUser
  articlesBySource: Partial<Record<ArticleSourceId, SourceArticle[]>>
  scannedRevisionCount: number
  seedReports: SeedReport[]
  directCountsBySource: Partial<Record<ArticleSourceId, number>>
  candidateCountsByOrigin: Record<string, number>
  candidateCount: number
  tasks: FeedTask[]
  taskCountsByOrigin: Record<string, number>
  /** By `<source ID>|<seed>`. */
  taskCountsBySeed: Record<string, number>
  chunkCount: number
  pageIdsPerChunk: number
  taskSearchCount: number
  requestCount: number
  durationMs: number
}

export function getSeedReportKey(sourceId: string, seed: string): string {
  return `${sourceId}|${seed}`
}

function countBy<ListItem>(
  list: ListItem[],
  getKey: (listItem: ListItem) => string | null,
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const listItem of list) {
    const key = getKey(listItem)
    if (key !== null) counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

export async function fetchUser(api: WikiApi, username: string): Promise<FeedUser> {
  if (!username) return { exists: false, editCount: 0 }
  const response = await api.get({ list: 'users', ususers: username, usprop: 'editcount' })
  const user = response.query?.users?.[0]
  if (!user || user.missing || user.invalid) return { exists: false, editCount: 0 }
  return { exists: true, editCount: user.editcount ?? 0 }
}

/** Stages 1 and 2: the tasks on the candidate articles, each with its origin. */
export async function runFeed(api: WikiApi, request: FeedRequest): Promise<FeedRun> {
  const startTime = performance.now()
  const requestCountBefore = api.requestCount
  const getArticleLimit = (sourceId: ArticleSourceId) =>
    Math.max(
      request.sourcesConfig[sourceId]?.pages ?? 0,
      request.sourcesConfig[sourceId]?.seeds ?? 0,
    )

  const user = await fetchUser(api, request.username)
  const recentEdits = user.exists
    ? await getRecentlyEditedArticles(api, request.username, getArticleLimit('edits'))
    : { articles: [], scannedRevisionCount: 0 }
  const articlesBySource: Partial<Record<ArticleSourceId, SourceArticle[]>> = {
    interests: getInterestArticles(request.interests, getArticleLimit('interests')),
    edits: recentEdits.articles,
  }

  const { candidates, seedReports, directCountsBySource } = await collectCandidates(
    api,
    request.sourcesConfig,
    articlesBySource,
    request.similarArticlesPerSeed,
  )
  const candidatesByPageId = new Map(
    [...candidates.values()].map((candidate) => [candidate.pageId, candidate]),
  )
  const taskSearch = await findTasks(api, request.taskTypes, [...candidatesByPageId.keys()])
  const tasks: FeedTask[] = taskSearch.tasks.map((task) => ({
    ...task,
    origin: candidatesByPageId.get(task.pageId)!.origin,
  }))

  return {
    user,
    articlesBySource,
    scannedRevisionCount: recentEdits.scannedRevisionCount,
    seedReports,
    directCountsBySource,
    candidateCountsByOrigin: countBy([...candidates.values()], (candidate) =>
      getOriginKey(candidate.origin),
    ),
    candidateCount: candidates.size,
    tasks,
    taskCountsByOrigin: countBy(tasks, (task) => getOriginKey(task.origin)),
    taskCountsBySeed: countBy(tasks, (task) =>
      task.origin.seed === undefined
        ? null
        : getSeedReportKey(task.origin.sourceId, task.origin.seed),
    ),
    chunkCount: taskSearch.chunkCount,
    pageIdsPerChunk: taskSearch.pageIdsPerChunk,
    taskSearchCount: taskSearch.searchCount,
    requestCount: api.requestCount - requestCountBefore,
    durationMs: Math.round(performance.now() - startTime),
  }
}

export interface PageDetails {
  description?: string
  thumbnailUrl?: string
  /** ProtectionFilter removes tasks on pages with an edit restriction. */
  isEditProtected: boolean
}

const MAX_PAGE_IDS_PER_DETAILS_REQUEST = 50

/** Descriptions, thumbnails and edit protection for the tasks that the page shows. */
export async function fetchPageDetails(
  api: WikiApi,
  pageIds: number[],
): Promise<Map<number, PageDetails>> {
  const detailsByPageId = new Map<number, PageDetails>()
  const responses = await Promise.all(
    chunkList(pageIds, MAX_PAGE_IDS_PER_DETAILS_REQUEST).map((pageIdChunk) =>
      api.get({
        prop: 'info|pageimages|description',
        inprop: 'protection',
        piprop: 'thumbnail',
        pithumbsize: '200',
        pilimit: String(pageIdChunk.length),
        pageids: pageIdChunk.join('|'),
      }),
    ),
  )
  for (const response of responses) {
    for (const page of response.query?.pages ?? []) {
      detailsByPageId.set(page.pageid, {
        description: page.description,
        thumbnailUrl: page.thumbnail?.source,
        // Cascading protection comes from another page. page_restrictions does not list it.
        isEditProtected: (page.protection ?? []).some(
          (restriction: { type: string; source?: string }) =>
            restriction.type === 'edit' && !restriction.source,
        ),
      })
    }
  }
  return detailsByPageId
}
