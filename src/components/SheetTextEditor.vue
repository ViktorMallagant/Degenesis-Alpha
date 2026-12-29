<template>
  <div class="sheet-text-editor mb-5">
    <label :for="fieldId" class="text-subtitle-1 font-weight-bold">{{ label }}</label>
    <div class="sheet-text-tools d-flex flex-wrap align-center mb-2" role="group" :aria-label="label">
      <v-btn v-for="style in sheetStyles" :key="style" type="button" size="small" variant="tonal"
        :disabled="readonly || preview" @mousedown.prevent @click="apply(style)">
        {{ $t(`messages.privateSheet.format.${style}`) }}
      </v-btn>
      <v-btn v-if="!hidePreview" type="button" size="small" variant="outlined" :aria-pressed="preview" @click="preview = !preview">
        {{ $t('messages.privateSheet.format.preview') }}
      </v-btn>
    </div>
    <SheetTextPreview v-if="preview" :value="modelValue" class="sheet-text-input" />
    <textarea v-else :id="fieldId" ref="input" class="sheet-text-input"
      :value="source.text" :rows="rows" :readonly="readonly" autocomplete="off" @input="onInput" />
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref } from 'vue'
import SheetTextPreview from './SheetTextPreview.vue'
import { decodeSheetText, encodeSheetText, formatSheetSelection, sheetStyles, type SheetStyle } from '@/util/sheetFormatting'

const props = defineProps<{ modelValue: string; label: string; rows: number; readonly?: boolean; hidePreview?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()
const fieldId = `sheet-text-${getCurrentInstance()!.uid}`
const input = ref<HTMLTextAreaElement>()
const preview = ref(false)
const source = computed(() => decodeSheetText(props.modelValue))

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', encodeSheetText(target.value, source.value.formatted))
}

async function apply(style: SheetStyle) {
  const field = input.value
  if (!field || props.readonly) return
  const result = formatSheetSelection(field.value, field.selectionStart, field.selectionEnd, style, source.value.formatted)
  emit('update:modelValue', encodeSheetText(result.text, true))
  await nextTick()
  if (input.value === field && !props.readonly) {
    field.focus()
    field.setSelectionRange(result.start, result.end)
  }
}
</script>

<style scoped>
.sheet-text-tools { gap: 4px; }
.sheet-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.75rem;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
}
textarea.sheet-text-input { display: block; resize: vertical; }
textarea.sheet-text-input:focus-visible { outline: 2px solid rgb(var(--v-theme-primary)); outline-offset: 1px; }
</style>
