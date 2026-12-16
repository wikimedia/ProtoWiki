/**
 * Stage 3 of the feed: EditCountBlendPolicy and TaskBlender of the PoC.
 */

import { getOriginKey, type TaskOrigin } from './candidates'

export interface BlendBracket {
  minEditCount: number
  /** The share of the feed positions by origin key, for example `edits:direct`. */
  shares: Record<string, number>
}

/** The default of GENewcomerTasksFeedBlendShares in the PoC. */
export const DEFAULT_BLEND_BRACKETS: BlendBracket[] = [
  { minEditCount: 0, shares: { 'interests:seed': 0.7, 'edits:direct': 0.15, 'edits:seed': 0.15 } },
  { minEditCount: 1000, shares: { 'interests:seed': 0.2, 'edits:direct': 0.5, 'edits:seed': 0.3 } },
]

/** EditCountBlendPolicy::getShares(): the bracket with the largest minimum at or below the edit count. */
export function getShares(brackets: BlendBracket[], editCount: number): Record<string, number> {
  let shares: Record<string, number> = {}
  for (const bracket of [...brackets].sort(
    (first, second) => first.minEditCount - second.minEditCount,
  )) {
    if (editCount >= bracket.minEditCount) shares = bracket.shares
  }
  return shares
}

export interface BlendableTask {
  origin: TaskOrigin
}

/** A seeded random number generator (mulberry32), so that a shuffle seed reproduces an order. */
export function createRandom(shuffleSeed: number): () => number {
  let state = shuffleSeed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleList<ListItem>(list: ListItem[], random: () => number): ListItem[] {
  const shuffled = [...list]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

/** TaskBlender::getQueuesByOrigin(): tasks by origin key, with the seeds taking turns. */
function getQueuesByOrigin<Task extends BlendableTask>(
  tasks: Task[],
  random: () => number,
): Map<string, Task[]> {
  const tasksBySeedByOrigin = new Map<string, Map<string, Task[]>>()
  for (const task of tasks) {
    const originKey = getOriginKey(task.origin)
    const tasksBySeed = tasksBySeedByOrigin.get(originKey) ?? new Map<string, Task[]>()
    tasksBySeedByOrigin.set(originKey, tasksBySeed)
    const seedKey = task.origin.seed ?? ''
    tasksBySeed.set(seedKey, [...(tasksBySeed.get(seedKey) ?? []), task])
  }

  const queues = new Map<string, Task[]>()
  for (const [originKey, tasksBySeed] of tasksBySeedByOrigin) {
    // Grouping by position and then flattening takes one task from each seed in turn.
    const tasksByPosition: Task[][] = []
    for (const seedKey of shuffleList([...tasksBySeed.keys()], random)) {
      shuffleList(tasksBySeed.get(seedKey)!, random).forEach((task, position) => {
        ;(tasksByPosition[position] ??= []).push(task)
      })
    }
    queues.set(originKey, tasksByPosition.flat())
  }
  return queues
}

/** TaskBlender::selectOrigin(): the origin that is the most behind its share at the position. */
function selectOrigin(
  queues: Map<string, unknown[]>,
  servedCounts: Map<string, number>,
  shares: Record<string, number>,
  position: number,
): string {
  let selectedKey: string | null = null
  let largestDeficit = -Infinity
  for (const originKey of queues.keys()) {
    const share = shares[originKey] ?? 0
    if (share <= 0) continue
    const deficit = share * (position + 1) - servedCounts.get(originKey)!
    if (deficit > largestDeficit) {
      largestDeficit = deficit
      selectedKey = originKey
    }
  }
  return selectedKey ?? queues.keys().next().value!
}

/**
 * TaskBlender::blend(): each origin gets its share of the positions. When an origin has no
 * more tasks, the other origins fill its positions. An origin without a share gets
 * positions only when no other origin has tasks.
 */
export function blendTasks<Task extends BlendableTask>(
  tasks: Task[],
  shares: Record<string, number>,
  limit: number,
  random: () => number,
): Task[] {
  const queues = getQueuesByOrigin(tasks, random)
  const servedCounts = new Map([...queues.keys()].map((originKey) => [originKey, 0]))
  const blendedTasks: Task[] = []
  while (queues.size && blendedTasks.length < limit) {
    const originKey = selectOrigin(queues, servedCounts, shares, blendedTasks.length)
    const queue = queues.get(originKey)!
    blendedTasks.push(queue.shift()!)
    servedCounts.set(originKey, servedCounts.get(originKey)! + 1)
    if (!queue.length) queues.delete(originKey)
  }
  return blendedTasks
}
