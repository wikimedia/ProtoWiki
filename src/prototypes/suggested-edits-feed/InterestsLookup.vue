<script setup lang="ts">
import { ref, watch } from 'vue'
import { CdxMultiselectLookup, type ChipInputItem, type MenuItemData } from '@wikimedia/codex'

import { wikimediaApiFetchHeaders, wikiHostFromLang } from '@/config'

import { WikiApi } from './feed/wikiApi'

const props = defineProps<{ wikiLang: string }>()
const interests = defineModel<string[]>({ required: true })

const inputChips = ref<ChipInputItem[]>([])
const inputValue = ref('')
const menuItems = ref<MenuItemData[]>([])
let abortController: AbortController | null = null
let debounceTimer: ReturnType<typeof setTimeout> | undefined

watch(
  interests,
  (titles) => {
    inputChips.value = titles.map((title) => ({ value: title }))
  },
  { immediate: true },
)

function onInput(query: string): void {
  clearTimeout(debounceTimer)
  abortController?.abort()
  if (!query.trim()) {
    menuItems.value = []
    return
  }
  debounceTimer = setTimeout(async () => {
    abortController = new AbortController()
    const api = new WikiApi(
      wikiHostFromLang(props.wikiLang),
      wikimediaApiFetchHeaders('suggested-edits-feed'),
      abortController.signal,
    )
    try {
      const [, titles] = await api.get<[string, string[]]>({
        action: 'opensearch',
        search: query,
        namespace: '0',
        limit: '10',
        redirects: 'resolve',
      })
      menuItems.value = titles.map((title) => ({ value: title, label: title }))
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) menuItems.value = []
    }
  }, 200)
}
</script>

<template>
  <CdxMultiselectLookup
    v-model:selected="interests"
    v-model:input-chips="inputChips"
    v-model:input-value="inputValue"
    :menu-items="menuItems"
    placeholder="Add an article"
    @input="onInput"
  >
    <template #no-results>No matching articles</template>
  </CdxMultiselectLookup>
</template>
