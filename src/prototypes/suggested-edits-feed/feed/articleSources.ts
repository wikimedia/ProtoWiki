/**
 * Stage 1 inputs: the article sources of the PoC (InterestsArticleSource and
 * RecentEditsArticleSource). Each source gives main namespace articles, the most relevant
 * first.
 */

import { chunkList, toDbKey, toDisplayTitle, type WikiApi } from './wikiApi'

export interface SourceArticle {
  title: string
  /** Unknown until the collector looks up the page. */
  pageId?: number
}

export type ArticleSourceId = 'interests' | 'edits'

/** RecentEditsArticleSource::REVISION_SCAN_LIMIT */
const REVISION_SCAN_LIMIT = 1000

/** `uclimit` and `pageids` limits for clients without the apihighlimits right. */
const MAX_CONTRIBUTIONS_PER_REQUEST = 500
const MAX_PAGE_IDS_PER_INFO_REQUEST = 50

/** InterestsArticleSource: the interests of the request, as typed. */
export function getInterestArticles(interests: string[], limit: number): SourceArticle[] {
  const seenDbKeys = new Set<string>()
  const articles: SourceArticle[] = []
  for (const interest of interests) {
    const dbKey = toDbKey(interest)
    if (!dbKey || dbKey.includes('#') || seenDbKeys.has(dbKey)) continue
    seenDbKeys.add(dbKey)
    articles.push({ title: toDisplayTitle(interest) })
  }
  return articles.slice(0, limit)
}

export interface RecentEditsResult {
  articles: SourceArticle[]
  scannedRevisionCount: number
}

/**
 * RecentEditsArticleSource: the main namespace articles from the latest 1000 revisions of
 * the user, without redirects, each one time, the most recently edited first.
 */
export async function getRecentlyEditedArticles(
  api: WikiApi,
  username: string,
  limit: number,
): Promise<RecentEditsResult> {
  if (!username || limit <= 0) {
    return { articles: [], scannedRevisionCount: 0 }
  }
  const editedPages = new Map<number, string>()
  let scannedRevisionCount = 0
  let continueParams: Record<string, string> = {}
  while (scannedRevisionCount < REVISION_SCAN_LIMIT) {
    const response = await api.get({
      list: 'usercontribs',
      ucuser: username,
      ucprop: 'title|ids',
      uclimit: String(
        Math.min(MAX_CONTRIBUTIONS_PER_REQUEST, REVISION_SCAN_LIMIT - scannedRevisionCount),
      ),
      ...continueParams,
    })
    const contributions: { ns: number; title: string; pageid: number }[] =
      response.query?.usercontribs ?? []
    scannedRevisionCount += contributions.length
    for (const contribution of contributions) {
      // The first revision of a page is its most recent edit, so the order stays.
      if (contribution.ns === 0 && !editedPages.has(contribution.pageid)) {
        editedPages.set(contribution.pageid, contribution.title)
      }
    }
    if (!response.continue) break
    continueParams = response.continue
  }
  // usercontribs does not tell redirects. Look up the pages in order until there are enough.
  const articles: SourceArticle[] = []
  for (const pageIdChunk of chunkList([...editedPages.keys()], MAX_PAGE_IDS_PER_INFO_REQUEST)) {
    const response = await api.get({ prop: 'info', pageids: pageIdChunk.join('|') })
    const pagesById = new Map<number, { redirect?: boolean; missing?: boolean }>(
      (response.query?.pages ?? []).map((page: { pageid: number }) => [page.pageid, page]),
    )
    for (const pageId of pageIdChunk) {
      const page = pagesById.get(pageId)
      if (page && !page.redirect && !page.missing) {
        articles.push({ title: editedPages.get(pageId)!, pageId })
      }
    }
    if (articles.length >= limit) break
  }
  return { articles: articles.slice(0, limit), scannedRevisionCount }
}
