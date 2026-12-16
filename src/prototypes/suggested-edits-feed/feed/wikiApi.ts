/**
 * Small Action API client for one wiki: anonymous CORS GET requests, a cap on parallel
 * requests, and a request counter for the diagnostics.
 */

export type ApiParams = Record<string, string>

/** Parallel requests to one wiki. The API etiquette asks clients to keep this low. */
const MAX_PARALLEL_REQUESTS = 4

export class WikiApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message)
  }
}

export class WikiApi {
  requestCount = 0
  private activeRequestCount = 0
  private readonly waitingRequests: (() => void)[] = []

  constructor(
    readonly host: string,
    private readonly headers: HeadersInit,
    private readonly signal?: AbortSignal,
  ) {}

  async get<ResponseBody = any>(params: ApiParams): Promise<ResponseBody> {
    await this.acquireSlot()
    try {
      this.requestCount++
      const query = new URLSearchParams({
        action: 'query',
        format: 'json',
        formatversion: '2',
        origin: '*',
        ...params,
      })
      const response = await fetch(`https://${this.host}/w/api.php?${query}`, {
        headers: this.headers,
        signal: this.signal,
      })
      if (!response.ok) {
        throw new WikiApiError(`HTTP ${response.status} from ${this.host}`, 'http')
      }
      const body = await response.json()
      if (body.error) {
        throw new WikiApiError(body.error.info ?? body.error.code, body.error.code)
      }
      return body as ResponseBody
    } finally {
      this.releaseSlot()
    }
  }

  private acquireSlot(): Promise<void> {
    if (this.activeRequestCount < MAX_PARALLEL_REQUESTS) {
      this.activeRequestCount++
      return Promise.resolve()
    }
    return new Promise((resolve) => this.waitingRequests.push(resolve))
  }

  private releaseSlot(): void {
    const nextRequest = this.waitingRequests.shift()
    if (nextRequest) {
      // The slot goes to the next request directly, so the active count stays the same.
      nextRequest()
    } else {
      this.activeRequestCount--
    }
  }
}

/** The DB key form of a title: underscores, first letter in upper case. */
export function toDbKey(title: string): string {
  const withUnderscores = title.trim().replace(/[ _]+/g, '_')
  return withUnderscores.charAt(0).toUpperCase() + withUnderscores.slice(1)
}

export function toDisplayTitle(title: string): string {
  return toDbKey(title).replace(/_/g, ' ')
}

export function chunkList<ListItem>(list: ListItem[], chunkSize: number): ListItem[][] {
  const chunks: ListItem[][] = []
  for (let start = 0; start < list.length; start += chunkSize) {
    chunks.push(list.slice(start, start + chunkSize))
  }
  return chunks
}
