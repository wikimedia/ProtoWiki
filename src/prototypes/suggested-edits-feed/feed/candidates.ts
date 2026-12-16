/**
 * Stage 1 of the feed: CandidateCollector and SimilarArticlesFinder of the PoC.
 */

import type { ArticleSourceId, SourceArticle } from './articleSources'
import { chunkList, toDbKey, type WikiApi } from './wikiApi'

export type OriginMode = 'direct' | 'seed'

export interface TaskOrigin {
  sourceId: ArticleSourceId
  mode: OriginMode
  /** For the seed mode, the title of the article that the candidate is similar to. */
  seed?: string
}

/** TaskOrigin::getKey(), for example `edits:direct`. */
export function getOriginKey(origin: TaskOrigin): string {
  return `${origin.sourceId}:${origin.mode}`
}

export interface SourceLimits {
  /** The number of articles whose tasks the feed suggests directly. */
  pages?: number
  /** The number of articles that the feed uses to find similar articles. */
  seeds?: number
}

export type FeedSourcesConfig = Partial<Record<ArticleSourceId, SourceLimits>>

export interface Candidate {
  pageId: number
  title: string
  origin: TaskOrigin
}

export interface SeedReport {
  sourceId: ArticleSourceId
  seed: string
  /** The number of articles that the morelike search gave. */
  similarCount: number
  /** The similar articles that kept this seed as origin (no earlier origin had them). */
  ownedCandidateCount: number
  /** True when another source already used the same seed. */
  skipped: boolean
}

export interface CandidateCollection {
  /** By DB key, direct candidates first. */
  candidates: Map<string, Candidate>
  seedReports: SeedReport[]
  directCountsBySource: Partial<Record<ArticleSourceId, number>>
}

/** `srlimit` maximum for clients without the apihighlimits right. */
const MAX_SEARCH_RESULTS_PER_REQUEST = 500
const MAX_TITLES_PER_INFO_REQUEST = 50

/**
 * SimilarArticlesFinder::findSimilarArticles(): a morelike search without a task type, so
 * CirrusSearch can share the cached result with all users and task types.
 */
export async function findSimilarArticles(
  api: WikiApi,
  seed: string,
  limit: number,
): Promise<SourceArticle[]> {
  const response = await api.get({
    list: 'search',
    // morelike takes the rest of the search term as its value, so quotes would become part of the title.
    srsearch: 'morelike:' + toDbKey(seed),
    srnamespace: '0',
    srlimit: String(Math.min(limit, MAX_SEARCH_RESULTS_PER_REQUEST)),
    srprop: '',
    srinfo: '',
  })
  return (response.query?.search ?? []).map((match: { title: string; pageid: number }) => ({
    title: match.title,
    pageId: match.pageid,
  }))
}

/**
 * CandidateCollector::collect(). An article that comes from more than one origin keeps one
 * of them: a direct origin before a seed origin, and then the first source in the
 * configuration.
 */
export async function collectCandidates(
  api: WikiApi,
  sourcesConfig: FeedSourcesConfig,
  articlesBySource: Partial<Record<ArticleSourceId, SourceArticle[]>>,
  similarArticlesPerSeed: number,
): Promise<CandidateCollection> {
  const directCandidates = new Map<string, { article: SourceArticle; origin: TaskOrigin }>()
  const seedJobs: { sourceId: ArticleSourceId; seed: SourceArticle; skipped: boolean }[] = []
  const usedSeedDbKeys = new Set<string>()
  const directCountsBySource: Partial<Record<ArticleSourceId, number>> = {}

  for (const [sourceId, limits] of Object.entries(sourcesConfig) as [
    ArticleSourceId,
    SourceLimits,
  ][]) {
    const articles = articlesBySource[sourceId] ?? []
    const directArticles = articles.slice(0, limits.pages ?? 0)
    directCountsBySource[sourceId] = directArticles.length
    for (const article of directArticles) {
      const dbKey = toDbKey(article.title)
      if (!directCandidates.has(dbKey)) {
        directCandidates.set(dbKey, { article, origin: { sourceId, mode: 'direct' } })
      }
    }
    for (const seed of articles.slice(0, limits.seeds ?? 0)) {
      // Two sources can have the same article. One search for it is sufficient.
      const seedDbKey = toDbKey(seed.title)
      seedJobs.push({ sourceId, seed, skipped: usedSeedDbKeys.has(seedDbKey) })
      usedSeedDbKeys.add(seedDbKey)
    }
  }

  // The searches run in parallel, but the merge below keeps the order of the PoC.
  const similarArticlesBySeed = await Promise.all(
    seedJobs.map((job) =>
      job.skipped ? [] : findSimilarArticles(api, job.seed.title, similarArticlesPerSeed),
    ),
  )

  const seedCandidates = new Map<string, { article: SourceArticle; origin: TaskOrigin }>()
  const seedReports: SeedReport[] = seedJobs.map((job, jobIndex) => {
    const origin: TaskOrigin = { sourceId: job.sourceId, mode: 'seed', seed: job.seed.title }
    let ownedCandidateCount = 0
    for (const article of similarArticlesBySeed[jobIndex]) {
      const dbKey = toDbKey(article.title)
      if (!seedCandidates.has(dbKey)) {
        seedCandidates.set(dbKey, { article, origin })
        if (!directCandidates.has(dbKey)) ownedCandidateCount++
      }
    }
    return {
      sourceId: job.sourceId,
      seed: job.seed.title,
      similarCount: similarArticlesBySeed[jobIndex].length,
      ownedCandidateCount,
      skipped: job.skipped,
    }
  })

  // `$directOrigins + $seedOrigins` in the PoC: the direct origin wins.
  const mergedCandidates = new Map(directCandidates)
  for (const [dbKey, seedCandidate] of seedCandidates) {
    if (!mergedCandidates.has(dbKey)) mergedCandidates.set(dbKey, seedCandidate)
  }
  await addMissingPageIds(api, mergedCandidates)

  // CandidateCollector::addPageIds() keeps only existing pages.
  const candidates = new Map<string, Candidate>()
  for (const [dbKey, { article, origin }] of mergedCandidates) {
    if (article.pageId) {
      candidates.set(dbKey, { pageId: article.pageId, title: article.title, origin })
    }
  }
  return { candidates, seedReports, directCountsBySource }
}

/** Interests used as direct articles have no page ID yet. */
async function addMissingPageIds(
  api: WikiApi,
  candidates: Map<string, { article: SourceArticle }>,
): Promise<void> {
  const articlesWithoutPageId = [...candidates.values()]
    .map(({ article }) => article)
    .filter((article) => !article.pageId)
  for (const articleChunk of chunkList(articlesWithoutPageId, MAX_TITLES_PER_INFO_REQUEST)) {
    const response = await api.get({
      prop: 'info',
      titles: articleChunk.map((article) => article.title).join('|'),
    })
    const pageIdsByTitle = new Map<string, number>()
    for (const page of response.query?.pages ?? []) {
      if (!page.missing && !page.invalid) pageIdsByTitle.set(toDbKey(page.title), page.pageid)
    }
    for (const normalization of response.query?.normalized ?? []) {
      const pageId = pageIdsByTitle.get(toDbKey(normalization.to))
      if (pageId) pageIdsByTitle.set(toDbKey(normalization.from), pageId)
    }
    for (const article of articleChunk) {
      article.pageId = pageIdsByTitle.get(toDbKey(article.title))
    }
  }
}
