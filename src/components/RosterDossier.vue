<template>
  <section class="roster-dossier pa-4 mx-auto">
    <header class="d-flex flex-wrap align-center justify-space-between mb-2" style="gap: 8px">
      <h1 class="text-h5">{{ $t('messages.privateSheet.dossier') }}</h1>
      <v-btn v-if="gmView && editable" type="button" variant="outlined" @click="editing = !editing">
        {{ $t(editing ? 'messages.privateSheet.readingView' : 'messages.privateSheet.edit') }}
      </v-btn>
    </header>
    <p v-if="local" class="text-body-2 mb-4">Saved in this browser and included in JSON exports and submissions for GM approval. Keep the Dossier suitable for other players.</p>
    <p v-else-if="showEditor" class="text-body-2 mb-4">Use <strong>Save to cloud</strong> to save these changes. A Player Facing PC shares this Dossier with signed-in players.</p>
    <template v-if="showEditor">
      <SheetTextEditor v-for="field in dossierFields" :key="field" :model-value="modelValue[field]"
        :label="$t(`messages.privateSheet.${field}`)" :rows="5" :hide-preview="gmView"
        @update:model-value="value => emit('update:modelValue', { ...modelValue, [field]: value ?? '' })" />
    </template>
    <template v-else>
      <div v-for="field in dossierFields" :key="field" class="mb-5">
        <h2 class="text-subtitle-1 font-weight-bold">{{ $t(`messages.privateSheet.${field}`) }}</h2>
        <SheetTextPreview :value="modelValue[field]" />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { dossierFields, type Dossier } from '@/store/campaignRoster'
import SheetTextEditor from './SheetTextEditor.vue'
import SheetTextPreview from './SheetTextPreview.vue'

const props = defineProps<{ modelValue: Dossier; editable: boolean; local: boolean; gmView?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', dossier: Dossier): void }>()
const editing = ref(false)
const showEditor = computed(() => props.editable && (!props.gmView || editing.value))
</script>

<style scoped>
.roster-dossier { max-width: 920px; }
@media print { .roster-dossier { display: none; } }
</style>
