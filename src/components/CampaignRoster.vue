<template>
  <section class="cloud-roster">
    <header class="roster-header elevation-2">
      <h1>Cloud Roster</h1>
      <v-spacer />
      <v-btn variant="outlined" @click="refresh" :disabled="loading || working">Refresh roster</v-btn>
    </header>

    <div class="pa-4 pa-md-7">
      <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
      <v-alert v-if="notice" type="success" variant="tonal" class="mb-4">{{ notice }}</v-alert>
      <v-alert v-if="!ready && loading" type="info" variant="tonal">Loading cloud roster…</v-alert>
      <v-alert v-else-if="!ready && error" type="info" variant="tonal">
        The Cloud Roster may still need to be enabled in Supabase. Your local gallery is unaffected.
      </v-alert>

      <template v-if="ready">
        <v-alert v-if="!gm" type="info" variant="tonal" class="mb-4">
          Player Facing characters and your own submissions appear here. To submit a character and its Dossier, open it from your local gallery and choose <strong>Submit for GM approval</strong>.
        </v-alert>
        <div class="roster-filters mb-5">
          <v-text-field v-model="search" label="Search by character name" density="compact" variant="outlined" hide-details />
          <v-select v-model="cult" :items="cultOptions" label="Cult" clearable density="compact" variant="outlined" hide-details />
          <v-select v-model="status" :items="statusFilters" label="Character status" density="compact" variant="outlined" hide-details />
          <v-select v-if="gm" v-model="filter" :items="filters" label="Show" density="compact" variant="outlined" hide-details />
          <v-select v-if="gm" v-model="associatedPc" :items="pcOptions" label="Associated Player Character" clearable density="compact" variant="outlined" hide-details />
        </div>

        <p v-if="!visible.length" class="text-body-2 mb-4">No cloud characters match these filters.</p>
        <div v-else class="roster-grid">
          <v-card v-for="row in visible" :key="row.id" class="roster-card" variant="flat">
            <RosterPortrait :entry="row" :disabled="working" :can-crop="gm && row.owner_id !== null"
              @open="emit('open', row)" @crop="beginCrop(row)" />
            <v-card-text class="text-center pa-3">
              <h2 class="roster-name">{{ row.character_name }}</h2>
              <div class="text-body-2 mb-2">{{ cultLabel(row.cult) }}</div>
              <v-chip size="small" :color="row.player_facing || row.pc_player_facing ? 'green' : undefined">
                {{ row.is_npc ? (row.player_facing ? 'Player Facing NPC' : 'GM Only NPC') : row.pc_player_facing ? 'Player Facing PC' : `PC · ${campaignStatusLabels[row.review_status]}` }}
              </v-chip>
              <template v-for="{ key, label } in campaignLifecycle" :key="key">
                <v-chip v-if="row[key]" size="small" class="ms-1">{{ label }}</v-chip>
              </template>
            </v-card-text>
            <div class="roster-actions pa-3 pt-0">
              <v-btn block variant="outlined" :disabled="working" @click="emit('open', row)">{{ gm ? 'Open sheet' : 'View sheet' }}</v-btn>
              <v-btn v-if="gm && row.is_npc" block variant="tonal" :disabled="working" @click="manageId = row.id">Manage visibility</v-btn>
              <template v-else-if="gm">
                <v-btn v-if="row.owner_id === accountId" block variant="tonal" :disabled="working" @click="manageId = row.id">Manage as NPC</v-btn>
                <template v-if="row.review_status === 'submitted'">
                  <v-btn block color="green" variant="tonal" :disabled="working" @click="approvalTarget = row">Approve</v-btn>
                  <v-btn block color="amber" variant="tonal" :disabled="working" @click="review(row, 'changes_requested')">Request changes</v-btn>
                </template>
                <v-btn v-else-if="row.review_status === 'approved'" block variant="tonal" :disabled="working"
                  @click="setPcVisibility(row, !row.pc_player_facing)">{{ row.pc_player_facing ? 'Hide from other players' : 'Make Player Facing' }}</v-btn>
              </template>
              <v-btn v-if="gm" block color="error" variant="text" :disabled="working" @click="deletionTarget = row">Delete cloud character</v-btn>
            </div>
          </v-card>
        </div>
      </template>
    </div>

    <ImageCropperDialog v-if="cropTarget && gm" :model-value="true" :src="cropSource"
      @update:model-value="open => { if (!open) cropTarget = null }" @crop="saveCrop" />

    <v-dialog v-if="gm" :model-value="!!managed" max-width="520" @update:model-value="toggleManageDialog">
      <v-card v-if="managed">
        <v-card-title class="text-wrap">{{ managed.character_name }}</v-card-title>
        <v-card-text>
          <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
          <template v-if="managed.is_npc">
            <p class="mb-2">NPCs don’t need approval. Turn on Player Facing to publish the main sheet and Dossier. GM Notes always stay private.</p>
            <v-switch :model-value="managed.player_facing" label="Player Facing" color="primary" density="compact" hide-details
              :disabled="working" @update:model-value="value => changeVisibility(managed!, value === true)" />
            <v-divider class="my-3" />
            <v-switch v-for="tab in optionalNpcTabs" :key="tab.key" :model-value="managed[tab.key] === true"
              :label="`${tab.label}: ${managed[tab.key] ? 'Player Facing' : 'GM Only'}`" color="primary" density="compact" hide-details
              :disabled="working" @update:model-value="value => changeTabVisibility(managed!, tab.key, value === true)" />
            <v-select class="mt-4" :model-value="association[managed.id] ?? null" :items="pcOptions" label="Associated Player Character"
              :disabled="working" clearable density="compact" variant="outlined" hide-details @update:model-value="value => associate(managed!, value)" />
          </template>
          <template v-else>
            <p class="mb-4">This sheet was saved as a PC and can’t be published. Convert it in place to a GM-only NPC to manage its visibility. Its sheet, Dossier and GM Notes stay attached.</p>
            <v-btn variant="tonal" color="primary" :disabled="working" @click="convert(managed)">Convert to GM-only NPC</v-btn>
          </template>
        </v-card-text>
        <v-card-actions><v-spacer /><v-btn variant="text" @click="manageId = null">Done</v-btn></v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-if="gm" :model-value="!!approvalTarget" max-width="500" @update:model-value="closeApproval">
      <v-card v-if="approvalTarget">
        <v-card-title class="text-wrap">Approve {{ approvalTarget.character_name }}?</v-card-title>
        <v-card-text>Share the Main Sheet and Dossier with other signed-in players, or approve the sheet for the owner and GM only. The owner always sees their own Dossier and all regular tabs.</v-card-text>
        <v-card-actions class="flex-wrap">
          <v-btn variant="text" @click="closeApproval(false)">Cancel</v-btn>
          <v-btn variant="tonal" :disabled="working" @click="approve(false)">Approve privately</v-btn>
          <v-btn variant="tonal" color="green" :disabled="working" @click="approve(true)">Approve and share</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-if="gm" :model-value="!!deletionTarget" max-width="500" @update:model-value="closeDeletion">
      <v-card v-if="deletionTarget">
        <v-card-title class="text-wrap">Delete {{ deletionTarget.character_name }} from the Cloud Roster?</v-card-title>
        <v-card-text>This permanently removes the cloud sheet, Dossier, GM Notes, and roster associations. It does not delete browser-local character copies. This cannot be undone.</v-card-text>
        <v-card-actions>
          <v-spacer /><v-btn variant="text" @click="closeDeletion(false)">Cancel</v-btn>
          <v-btn color="error" variant="flat" :disabled="working" @click="deleteSelected">Delete permanently</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ImageCropperDialog from './ImageCropperDialog.vue'
import RosterPortrait from './RosterPortrait.vue'
import {
  CampaignConflict, CampaignSheetTooLarge, campaignLifecycle, campaignStatusLabels, deleteCampaignCharacter, getCampaignCharacter,
  isRosterSetupError, listCampaignEntries, listNpcLinks, optionalNpcTabs, setNpcLink, updateCampaignCardPortrait,
  updateCampaignCharacter, type CampaignCharacter, type CampaignEntry, type CampaignLifecycleFlag, type NpcTab, type ReviewStatus
} from '@/store/campaignRoster'

const props = defineProps<{ accountId: string; gm: boolean }>()
const emit = defineEmits<{ (e: 'open', row: CampaignEntry): void }>()
const { t, te } = useI18n()
const entries = ref<CampaignEntry[]>([])
const association = ref<Record<string, string>>({})
const ready = ref(false)
const loading = ref(true)
const working = ref(false)
const error = ref('')
const notice = ref('')
const search = ref('')
const cult = ref<string | null>(null)
const status = ref<'active' | CampaignLifecycleFlag>('active')
const filter = ref('all')
const associatedPc = ref<string | null>(null)
const manageId = ref<string | null>(null)
const approvalTarget = ref<CampaignEntry | null>(null)
const deletionTarget = ref<CampaignEntry | null>(null)
const cropTarget = ref<CampaignCharacter | null>(null)
const cropSource = computed(() => {
  const sheet = cropTarget.value?.sheet
  return sheet?.portraitOriginal ?? sheet?.portrait ?? sheet?.portraitFiche ?? ''
})
const managed = computed(() => entries.value.find(row => row.id === manageId.value))
function toggleManageDialog(open: boolean) {
  if (!open) manageId.value = null
}
const filters = [
  { title: 'All characters', value: 'all' }, { title: 'Awaiting review', value: 'submitted' },
  { title: 'All PCs', value: 'pcs' }, { title: 'Player Facing NPCs', value: 'facing' },
  { title: 'GM Only NPCs', value: 'private' }
]
const statusFilters = [
  { title: 'Active', value: 'active' },
  ...campaignLifecycle.map(({ key, label }) => ({ title: label, value: key }))
]

function cultLabel(value: string | null) {
  if (!value) return 'No Cult'
  const key = `culturesConceptsCults.${value}`
  return te(key) ? t(key) : value
}

const cultOptions = computed(() => Array.from(new Set(entries.value.map(row => row.cult || '')))
  .map(value => ({ value, title: cultLabel(value) })).sort((a,b) => a.title.localeCompare(b.title)))
const pcOptions = computed(() => entries.value.filter(row => !row.is_npc && row.review_status !== 'draft')
  .map(row => ({ value: row.id, title: row.character_name })).sort((a,b) => a.title.localeCompare(b.title)))
const visible = computed(() => entries.value.filter(row => {
  if (!row.character_name.toLowerCase().includes(search.value.trim().toLowerCase())) return false
  if (cult.value !== null && cult.value !== (row.cult || '')) return false
  if (status.value === 'active' ? row.is_inactive || row.is_deceased : !row[status.value]) return false
  if (!props.gm) return true
  if (associatedPc.value && association.value[row.id] !== associatedPc.value) return false
  if (filter.value === 'submitted') return row.review_status === 'submitted'
  if (filter.value === 'pcs') return !row.is_npc
  if (filter.value === 'facing') return row.is_npc && row.player_facing
  if (filter.value === 'private') return row.is_npc && !row.player_facing
  return true
}).sort((a,b) => a.character_name.localeCompare(b.character_name)))

let generation = 0
async function refresh() {
  const current = ++generation
  error.value = ''
  loading.value = true
  const { gm } = props
  try {
    const [rows, links] = await Promise.all([listCampaignEntries(gm), gm ? listNpcLinks() : []])
    if (current !== generation) return
    entries.value = rows
    association.value = Object.fromEntries(links.map(link => [link.npc_id, link.pc_id]))
    ready.value = true
  } catch (err) {
    if (current !== generation) return
    ready.value = false
    entries.value = []
    error.value = isRosterSetupError(err) ? 'The Cloud Roster needs its Supabase setup or visibility upgrade.' : 'Could not load the Cloud Roster.'
  } finally {
    if (current === generation) loading.value = false
  }
}

async function action(run: () => Promise<void>, message: string) {
  if (!props.gm || working.value) return
  const current = generation
  working.value = true
  error.value = ''
  try {
    await run()
    if (current === generation) await refresh()
  } catch (err) {
    if (current === generation) error.value = err instanceof CampaignConflict
      ? 'This sheet changed since you opened the roster. Refresh it before trying again.'
      : err instanceof CampaignSheetTooLarge ? 'The sheet is too large for cloud storage. Try a smaller portrait.' : message
  } finally {
    working.value = false
  }
}

async function beginCrop(row: CampaignEntry) {
  if (!props.gm || !row.owner_id || working.value) return
  const current = generation
  working.value = true
  error.value = ''
  try {
    const target = await getCampaignCharacter(row.id)
    if (generation !== current) return
    if (!target || !(target.sheet.portraitOriginal || target.sheet.portrait || target.sheet.portraitFiche)) {
      throw new Error('Card portrait is unavailable')
    }
    cropTarget.value = target
  } catch {
    if (generation === current) error.value = 'Could not open the card portrait.'
  } finally {
    working.value = false
  }
}

function saveCrop(image: string) {
  const target = cropTarget.value
  if (!target) return
  cropTarget.value = null
  return action(async () => { await updateCampaignCardPortrait(target, image) }, 'Could not save the card portrait.')
}

const review = (row: CampaignEntry, review_status: ReviewStatus) => action(async () => {
  await updateCampaignCharacter(row, { review_status })
}, 'Could not update the review status.')

function closeApproval(open: boolean) { if (!open) approvalTarget.value = null }
function closeDeletion(open: boolean) { if (!open) deletionTarget.value = null }

function approve(share: boolean) {
  const row = approvalTarget.value
  if (!row) return
  closeApproval(false)
  return action(async () => {
    await updateCampaignCharacter(row, { review_status: 'approved', pc_player_facing: share })
  }, 'Could not approve this character.')
}

function setPcVisibility(row: CampaignEntry, show: boolean) {
  if (show && !window.confirm(`Share ${row.character_name}’s Main Sheet and Dossier with other people signed in through Discord?`)) return
  return action(async () => {
    await updateCampaignCharacter(row, { pc_player_facing: show })
  }, 'Could not update this PC’s visibility.')
}

function deleteSelected() {
  const row = deletionTarget.value
  if (!row) return
  closeDeletion(false)
  return action(async () => {
    await deleteCampaignCharacter(row)
    notice.value = `Deleted the cloud record for ${row.character_name}. The deletion cannot be undone.`
  }, 'Could not delete this cloud character.')
}

const changeVisibility = (row: CampaignEntry, player_facing: boolean) => {
  const enabled = optionalNpcTabs.filter(tab => row[tab.key]).map(tab => tab.label)
  const tabs = ['Main Sheet', 'Dossier', ...enabled].join(', ')
  if (player_facing && !window.confirm(`Show these tabs for ${row.character_name} to anyone signed in through Discord? ${tabs}. GM Notes stay private.`)) return
  return action(async () => { await updateCampaignCharacter(row, { player_facing }) }, 'Could not update visibility.')
}

const changeTabVisibility = (row: CampaignEntry, tab: NpcTab, shown: boolean) => {
  const label = optionalNpcTabs.find(option => option.key === tab)?.label
  if (row.player_facing && shown && !window.confirm(`Show the ${label} tab for ${row.character_name} to anyone signed in through Discord?`)) return
  return action(async () => { await updateCampaignCharacter(row, { [tab]: shown }) }, 'Could not update tab visibility.')
}

const associate = (row: CampaignEntry, pcId: string | null) =>
  action(() => setNpcLink(row.id, pcId), 'Could not update the associated player character.')

function convert(row: CampaignEntry) {
  if (row.is_npc || row.owner_id !== props.accountId) return
  if (Object.values(association.value).includes(row.id)) {
    error.value = 'Remove this character from any Associated Player Character fields before converting it.'
    return
  }
  if (!window.confirm(`Convert ${row.character_name} to a GM-only NPC? This removes its PC approval status but keeps its sheet and notes.`)) return
  return action(async () => {
    await updateCampaignCharacter(row, { is_npc: true, review_status: 'draft' })
  }, 'Could not convert this sheet. Make sure the NPC conversion upgrade has been run in Supabase.')
}

watch(() => [props.accountId, props.gm], () => {
  ready.value = false
  entries.value = []
  manageId.value = null
  approvalTarget.value = null
  deletionTarget.value = null
  cropTarget.value = null
  status.value = 'active'
  notice.value = ''
  void refresh()
}, { immediate: true })
onUnmounted(() => { generation++ })
</script>

<style scoped>
.cloud-roster { min-height: 100vh; background: rgb(var(--v-theme-surface)); }
.roster-header {
  display: flex; align-items: center; flex-wrap: wrap; gap: 12px;
  padding: 20px 28px; background: rgb(var(--v-theme-surface-variant));
}
.roster-header h1 { font-size: 1rem; text-transform: uppercase; letter-spacing: .15em; }
.roster-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; }
.roster-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 20px; }
.roster-card { min-width: 0; display: flex; flex-direction: column; background: rgb(var(--v-theme-surface-variant)); }
.roster-name { font-size: .9rem; text-transform: uppercase; letter-spacing: .08em; overflow-wrap: anywhere; }
.roster-actions { display: grid; gap: 6px; margin-top: auto; }
</style>
