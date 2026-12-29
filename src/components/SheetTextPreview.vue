<template>
  <div class="sheet-text-preview">
    <FormattedBlocks v-if="source.formatted" :text="source.text" />
    <div v-else>{{ source.text || '—' }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, type VNode } from 'vue'
import { blockPrefix, decodeSheetText, parseSheetInline, type SheetInline } from '@/util/sheetFormatting'

const props = defineProps<{ value: string }>()
const source = computed(() => decodeSheetText(props.value))

function inline(parts: SheetInline[]): (string | VNode)[] {
  return parts.map(part => typeof part === 'string' ? part
    : h(part.emphasis === 'bold' ? 'strong' : 'em', inline(part.content)))
}

const FormattedBlocks = defineComponent({
  props: { text: { type: String, required: true } },
  setup(props) {
    return () => {
      const blocks: VNode[] = []
      let paragraph: (string | VNode)[] = []
      let list: VNode[] = []
      let listTag: 'ol' | 'ul' | undefined

      function endParagraph() {
        if (paragraph.length) blocks.push(h('div', paragraph))
        paragraph = []
      }
      function endList() {
        if (listTag) blocks.push(h(listTag, list))
        listTag = undefined
        list = []
      }

      for (const line of props.text.split(/\r?\n/)) {
        const prefix = line.match(blockPrefix)
        if (!prefix) {
          endList()
          if (paragraph.length) paragraph.push('\n')
          for (const part of inline(parseSheetInline(line))) paragraph.push(part)
          continue
        }
        endParagraph()
        const marker = prefix[1]
        const content = inline(parseSheetInline(line.slice(prefix[0].length)))
        if (marker.startsWith('#')) {
          endList()
          const tag = marker === '#' ? 'h3' : marker === '##' ? 'h4' : 'h5'
          blocks.push(h(tag, content))
        } else {
          const tag = marker === '-' ? 'ul' : 'ol'
          if (listTag !== tag) endList()
          listTag = tag
          list.push(h('li', tag === 'ol' ? { value: Number.parseInt(marker, 10) } : {}, content))
        }
      }
      endParagraph()
      endList()
      return blocks
    }
  }
})
</script>

<style scoped>
.sheet-text-preview { white-space: pre-wrap; overflow-wrap: anywhere; }
.sheet-text-preview :deep(h3), .sheet-text-preview :deep(h4), .sheet-text-preview :deep(h5) {
  margin-block: 0.6em 0.25em;
  font-weight: 700;
}
.sheet-text-preview :deep(ol), .sheet-text-preview :deep(ul) {
  margin-block: 0.35em;
  padding-inline-start: 1.75em;
}
</style>
