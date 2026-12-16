/**
 * The task types of a wiki and their CirrusSearch terms, as GrowthExperiments builds them
 * (TaskTypeHandler::getSearchTerm() and its subclasses).
 *
 * Sources:
 * - `paraminfo` of `list=growthtasks`: the task types that the wiki offers.
 * - Community Configuration (`GrowthSuggestedEdits`): templates, excluded templates and
 *   excluded categories. The key order is the order of the configuration loader, which
 *   decides which task wins when a page has more than one.
 */

import { toDbKey, type WikiApi } from './wikiApi'

export type TaskTypeHandlerId =
  | 'template-based'
  | 'link-recommendation'
  | 'image-recommendation'
  | 'section-image-recommendation'
  | 'revise-tone'

export interface FeedTaskType {
  /** The ID that the API uses, for example `link-recommendation`. */
  id: string
  label: string
  handlerId: TaskTypeHandlerId
  searchTerm: string
}

/** Production value of $wgGEReviseToneParagraphScoreThreshold (T432790). */
const REVISE_TONE_SCORE_THRESHOLD = 0.79

const TASK_TYPE_LABELS: Record<string, string> = {
  copyedit: 'Copyedit',
  references: 'Find references',
  update: 'Update articles',
  expand: 'Expand short articles',
  links: 'Add links between articles',
  'link-recommendation': 'Add a link',
  'image-recommendation': 'Add an image',
  'section-image-recommendation': 'Add a section image',
  'revise-tone': 'Revise tone',
}

interface TaskTypeConfig {
  disabled?: boolean
  templates?: string[]
  excludedTemplates?: string[]
  excludedCategories?: string[]
}

/** Util::escapeSearchTitleList(): one quoted, pipe-separated list of DB keys. */
function escapeSearchTitleList(titles: string[]): string {
  return (
    '"' +
    titles.map((title) => toDbKey(title).replace(/"/g, '\\"').replace(/\?/g, '\\?')).join('|') +
    '"'
  )
}

function getHandlerId(taskTypeId: string): TaskTypeHandlerId {
  switch (taskTypeId) {
    case 'link-recommendation':
    case 'image-recommendation':
    case 'section-image-recommendation':
    case 'revise-tone':
      return taskTypeId
    default:
      return 'template-based'
  }
}

/** TaskTypeHandler::getSearchTerm() and the overrides of the handlers. */
export function buildSearchTerm(handlerId: TaskTypeHandlerId, config: TaskTypeConfig): string {
  let searchTerm = ''
  if (config.excludedTemplates?.length) {
    searchTerm += '-hastemplate:' + escapeSearchTitleList(config.excludedTemplates) + ' '
  }
  if (config.excludedCategories?.length) {
    searchTerm += '-incategory:' + escapeSearchTitleList(config.excludedCategories) + ' '
  }
  switch (handlerId) {
    case 'template-based':
      return searchTerm + 'hastemplate:' + escapeSearchTitleList(config.templates ?? [])
    case 'link-recommendation':
      return searchTerm + 'hasrecommendation:link'
    case 'image-recommendation':
      return searchTerm + 'hasrecommendation:image -hastemplatecollection:infobox'
    case 'section-image-recommendation':
      return searchTerm + 'hasrecommendation:image_section -hasrecommendation:image'
    case 'revise-tone':
      return (
        searchTerm +
        'lasteditdate:<now-24h creationdate:<today-90d ' +
        `hasrecommendation:tone>${REVISE_TONE_SCORE_THRESHOLD} `
      )
  }
}

/** The task types of the wiki, in configuration order. */
export async function loadTaskTypes(api: WikiApi): Promise<FeedTaskType[]> {
  const [paramInfo, communityConfiguration] = await Promise.all([
    api.get({ action: 'paraminfo', modules: 'query+growthtasks' }),
    api.get({ meta: 'communityconfiguration', ccrprovider: 'GrowthSuggestedEdits' }),
  ])
  const taskTypesParam = paramInfo.paraminfo?.modules?.[0]?.parameters?.find(
    (param: { name: string }) => param.name === 'tasktypes',
  )
  const offeredTaskTypeIds = new Set<string>(
    Array.isArray(taskTypesParam?.type) ? taskTypesParam.type : [],
  )
  const configByKey: Record<string, TaskTypeConfig> =
    communityConfiguration.communityconfiguration?.data ?? {}

  const taskTypes: FeedTaskType[] = []
  for (const [configKey, config] of Object.entries(configByKey)) {
    const taskTypeId = configKey.replace(/_/g, '-')
    if (!offeredTaskTypeIds.has(taskTypeId) || config.disabled || typeof config !== 'object') {
      continue
    }
    const handlerId = getHandlerId(taskTypeId)
    if (handlerId === 'template-based' && !config.templates?.length) {
      continue
    }
    taskTypes.push({
      id: taskTypeId,
      label: TASK_TYPE_LABELS[taskTypeId] ?? taskTypeId,
      handlerId,
      searchTerm: buildSearchTerm(handlerId, config),
    })
  }
  return taskTypes
}
