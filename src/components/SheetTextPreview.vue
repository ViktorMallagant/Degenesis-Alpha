<template>
  <div class="sheet-text-preview">
    <FormattedBlocks v-if="source.formatted" :text="source.text" />
    <div v-else>{{ source.text || '—' }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, type VNode } from 'vue'
import { blockPrefix, decodeSheetText } from '@/util/sheetFormatting'

const props = defineProps<{ value: string }>()
const source = computed(() => decodeSheetText(props.value))

// Use fixed elements and Vue text nodes so the source can never introduce HTML.
function inline(text: string): (string | VNode)[] {
  const root: (string | VNode)[] = []
  const frames: { marker: string; content: (string | VNode)[] }[] = []
  const current = () => frames[frames.length - 1]?.content ?? root
  let cursor = 0
  for (const match of text.matchAll(/\\([\\*_#.-])|(\*\*|_)/g)) {
    const index = match.index!
    current().push(text.slice(cursor, index))
    cursor = index + match[0].length
    if (match[1]) {
      current().push(match[1])
      continue
    }
    const marker = match[2]
    const frame = frames[frames.length - 1]
    if (frame?.marker === marker && index > 0 && /\S/.test(text[index - 1])) {
      frames.pop()
      current().push(h(marker === '**' ? 'strong' : 'em', frame.content))
    } else if (index + marker.length < text.length && /\S/.test(text[index + marker.length]) &&
               !frames.some(open => open.marker === marker)) {
      frames.push({ marker, content: [] })
    } else {
      current().push(marker)
    }
  }
  current().push(text.slice(cursor))
  while (frames.length) {
    const frame = frames.pop()!
    current().push(frame.marker)
    for (const part of frame.content) current().push(part)
  }
  return root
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
          for (const part of inline(line)) paragraph.push(part)
          continue
        }
        endParagraph()
        const marker = prefix[1]
        const content = inline(line.slice(prefix[0].length))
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
