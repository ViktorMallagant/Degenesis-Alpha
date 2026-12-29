<template>
  <section class="roster-dossier pa-4 mx-auto">
    <h1 class="text-h5 mb-2">{{ $t('messages.privateSheet.dossier') }}</h1>
    <p v-if="local" class="text-body-2 mb-4">Saved in this browser and included in JSON exports and submissions for GM approval. Keep the Dossier suitable for other players.</p>
    <p v-else-if="editable" class="text-body-2 mb-4">Use <strong>Save to cloud</strong> to save these changes. A Player Facing PC shares this Dossier with signed-in players.</p>
    <template v-if="editable">
      <SheetTextEditor v-for="field in dossierFields" :key="field" :model-value="modelValue[field]"
        :label="$t(`messages.privateSheet.${field}`)" :rows="5"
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
import { dossierFields, type Dossier } from '@/store/campaignRoster'
import SheetTextEditor from './SheetTextEditor.vue'
import SheetTextPreview from './SheetTextPreview.vue'

defineProps<{ modelValue: Dossier; editable: boolean; local: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', dossier: Dossier): void }>()
</script>

<style scoped>
.roster-dossier { max-width: 920px; }
@media print { .roster-dossier { display: none; } }
</style>
