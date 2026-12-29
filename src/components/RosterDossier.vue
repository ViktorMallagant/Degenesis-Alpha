<template>
  <section class="roster-dossier pa-4 mx-auto">
    <h1 class="text-h5 mb-2">{{ $t('messages.privateSheet.dossier') }}</h1>
    <p v-if="local" class="text-body-2 mb-4">Saved in this browser and included in JSON exports and submissions for GM approval. Keep the Dossier suitable for other players.</p>
    <p v-else-if="editable" class="text-body-2 mb-4">Use <strong>Save to cloud</strong> to save these changes. A Player Facing PC shares this Dossier with signed-in players.</p>
    <template v-if="editable">
      <v-textarea v-for="field in dossierFields" :key="field" :model-value="modelValue[field]"
        :label="$t(`messages.privateSheet.${field}`)" variant="outlined" rows="5" auto-grow autocomplete="off"
        @update:model-value="value => emit('update:modelValue', { ...modelValue, [field]: value ?? '' })" />
    </template>
    <template v-else>
      <div v-for="field in dossierFields" :key="field" class="mb-5">
        <h2 class="text-subtitle-1 font-weight-bold">{{ $t(`messages.privateSheet.${field}`) }}</h2>
        <p class="dossier-text">{{ modelValue[field] || '—' }}</p>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { dossierFields, type Dossier } from '@/store/campaignRoster'
defineProps<{ modelValue: Dossier; editable: boolean; local: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', dossier: Dossier): void }>()
</script>

<style scoped>
.roster-dossier { max-width: 920px; }
.dossier-text { white-space: pre-wrap; overflow-wrap: anywhere; }
@media print { .roster-dossier { display: none; } }
</style>
