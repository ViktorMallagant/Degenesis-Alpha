<template>
  <section class="private-character-sheet doNotPrint pa-4">
    <header class="d-flex flex-wrap align-center justify-space-between mb-2" style="gap: 8px">
      <h1 class="text-h5">{{ $t(`messages.privateSheet.${kind}`) }}</h1>
      <v-btn v-if="!loading && !loadFailed" type="button" variant="outlined" :disabled="saving"
        @click="editing = !editing">
        {{ $t(editing ? 'messages.privateSheet.readingView' : 'messages.privateSheet.edit') }}
      </v-btn>
    </header>
    <p v-if="kind === 'dossier'" class="text-body-2 mb-5">
      {{ dossierPublic ? 'Visible to anyone signed in through Discord.'
        : dossierOnRoster ? 'Currently GM-only. If you publish this NPC, its Dossier becomes Player Facing.'
        : 'The saved Dossier is included when you export this character as JSON.' }}
      Keep secrets in GM Notes.
    </p>
    <p v-else class="text-body-2 mb-5">{{ $t('messages.privateSheet.help') }}</p>

    <v-progress-linear v-if="loading" indeterminate :aria-label="$t('messages.privateSheet.loading')" />
    <v-alert v-else-if="loadFailed" type="error" variant="tonal">
      {{ $t('messages.privateSheet.loadFailed') }}
      <v-btn variant="text" @click="load">{{ $t('messages.privateSheet.retry') }}</v-btn>
    </v-alert>
    <v-form v-else @submit.prevent="save">
      <template v-if="editing">
        <SheetTextEditor
          v-for="field in fields"
          :key="field"
          v-model="content[field]"
          :label="$t(`messages.privateSheet.${field}`)"
          :rows="kind === 'gm-notes' ? 12 : 5"
          :readonly="saving"
          hide-preview
        />
      </template>
      <template v-else>
        <div v-for="field in fields" :key="field" class="mb-5">
          <h2 v-if="kind === 'dossier'" class="text-subtitle-1 font-weight-bold">
            {{ $t(`messages.privateSheet.${field}`) }}
          </h2>
          <SheetTextPreview :value="content[field]" />
        </div>
      </template>
      <v-btn v-if="editing || dirty" type="submit" :disabled="!dirty" :loading="saving" color="primary">
        {{ $t('messages.saveCharacter') }}
      </v-btn>
      <span class="ms-3" role="status">
        <template v-if="dirty">{{ $t('messages.privateSheet.unsaved') }}</template>
        <template v-else-if="saved">{{ $t('messages.privateSheet.saved') }}</template>
      </span>
      <v-alert v-if="saveFailed" type="error" variant="tonal" class="mt-3">
        {{ $t('messages.privateSheet.saveFailed') }}
      </v-alert>
    </v-form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { supabase } from '@/auth/supabase'
import { getPrivateSheetId } from '@/store/privateSheetLink'
import SheetTextEditor from './SheetTextEditor.vue'
import SheetTextPreview from './SheetTextPreview.vue'

const props = defineProps<{
  kind: 'dossier' | 'gm-notes'
  characterName: string
  ownerId: string
  cloudCharacterId?: string
  dossierPublic?: boolean
  dossierOnRoster?: boolean
  dossierFallback?: Record<string, string>
}>()

const fields = props.kind === 'dossier'
  ? ['physicalDescription', 'personality', 'biography']
  : ['notes']
const content = ref<Record<string, string>>({})
const editing = ref(false)
const persisted = ref('')
const loading = ref(true)
const saving = ref(false)
const saved = ref(false)
const loadFailed = ref(false)
const saveFailed = ref(false)
const dirty = computed(() => !loading.value && !loadFailed.value &&
  JSON.stringify(content.value) !== persisted.value)
let characterId: string | undefined

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    if (!supabase) throw new Error('Supabase unavailable')
    characterId = props.cloudCharacterId ?? getPrivateSheetId(props.characterName)
    const { data, error } = await supabase.from('character_gm_sheets').select('content')
      .eq('owner_id', props.ownerId).eq('character_id', characterId)
      .eq('sheet_type', props.kind).maybeSingle()
    if (error) throw error
    content.value = Object.fromEntries(fields.map((field) => {
      const value = data?.content?.[field] ?? props.dossierFallback?.[field]
      return [field, typeof value === 'string' ? value : '']
    }))
    persisted.value = JSON.stringify(content.value)
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!supabase || !characterId || saving.value || !dirty.value) return
  if (props.kind === 'dossier' && props.dossierOnRoster && !window.confirm(
    'Save this Dossier? It is visible to signed-in players whenever this NPC is Player Facing.'
  )) return
  saving.value = true
  saveFailed.value = false
  const snapshot = { ...content.value }
  try {
    const { error } = await supabase.from('character_gm_sheets').upsert({
      owner_id: props.ownerId,
      character_id: characterId,
      sheet_type: props.kind,
      content: snapshot,
    })
    if (error) throw error
    persisted.value = JSON.stringify(snapshot)
    saved.value = true
  } catch {
    saveFailed.value = true
  } finally {
    saving.value = false
  }
}

function warnAboutUnsavedChanges(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', warnAboutUnsavedChanges)
  void load()
})
onUnmounted(() => window.removeEventListener('beforeunload', warnAboutUnsavedChanges))
</script>

<style scoped>
.private-character-sheet {
  max-width: 920px;
  margin-inline: auto;
}

@media print {
  .private-character-sheet {
    display: none;
  }
}
</style>
