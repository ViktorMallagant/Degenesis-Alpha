<template>
  <section class="campaign-roster pa-4 pa-md-8">
    <div class="d-flex flex-wrap align-center mb-4" style="gap: 12px">
      <h1 class="text-h5">Campaign Roster</h1>
      <v-spacer />
      <v-btn variant="text" @click="refresh" :disabled="loading || working">Refresh roster</v-btn>
    </div>
    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
    <v-alert v-if="loading" type="info" variant="tonal">Loading campaign roster…</v-alert>
    <template v-else>
      <v-alert v-if="!gm && !isMember && !error" type="info" variant="tonal" class="mb-4">
        Ask your GM to add this account to the campaign. Keep building characters in your local gallery in the meantime.
        <div class="mt-2">Player ID: <code>{{ accountId }}</code></div>
      </v-alert>
      <v-alert v-if="!ready && error" type="info" variant="tonal" class="mb-4">
        If this is the first visit since the update, the cloud roster may still need to be enabled in Supabase.
        Your local gallery is unaffected.
      </v-alert>

      <template v-if="ready">
        <div class="roster-filters mb-4">
          <v-text-field v-model="search" label="Search by character name" density="compact" variant="outlined" hide-details />
          <v-select v-model="cult" :items="cultOptions" label="Cult" clearable density="compact" variant="outlined" hide-details />
          <v-select v-if="gm" v-model="filter" :items="filters" label="Show" density="compact" variant="outlined" hide-details />
          <v-select v-if="gm" v-model="associatedPc" :items="pcOptions" label="Associated Player Character" clearable density="compact" variant="outlined" hide-details />
        </div>

        <p v-if="!visible.length" class="text-body-2 mb-4">No cloud characters match these filters.</p>
        <v-card v-for="row in visible" :key="row.id" class="mb-3" variant="outlined">
          <v-card-text class="d-flex flex-wrap align-start" style="gap: 12px">
            <div class="mr-auto">
              <div class="text-h6">{{ row.character_name }}</div>
              <div class="text-body-2 mb-2">{{ cultLabel(row.cult) }}</div>
              <v-chip size="small" :color="row.player_facing ? 'green' : undefined">
                {{ row.is_npc ? (row.player_facing ? 'Player Facing NPC' : 'GM Only NPC') : campaignStatusLabels[row.review_status] }}
              </v-chip>
            </div>
            <v-btn variant="outlined" :disabled="working" @click="emit('open', row.id)">
              {{ row.owner_id === accountId && (isMember || gm) ? 'Open sheet' : 'View sheet' }}
            </v-btn>
            <template v-if="gm && !row.is_npc && row.review_status === 'submitted'">
              <v-btn color="green" variant="tonal" :disabled="working" @click="review(row, 'approved')">Approve</v-btn>
              <v-btn color="amber" variant="tonal" :disabled="working" @click="review(row, 'changes_requested')">Request changes</v-btn>
            </template>
          </v-card-text>
          <v-card-actions v-if="gm && row.is_npc" class="flex-wrap px-4 pb-4" style="gap: 12px">
            <v-switch
              :model-value="row.player_facing" label="Player Facing" density="compact" hide-details
              :disabled="working" @update:model-value="value => changeVisibility(row, value === true)"
            />
            <v-select
              :model-value="association[row.id] ?? null" :items="pcOptions" label="Associated Player Character"
              :disabled="working" clearable density="compact" variant="outlined" hide-details
              style="min-width: min(100%, 260px)" @update:model-value="value => associate(row, value)"
            />
          </v-card-actions>
        </v-card>

        <v-expansion-panels v-if="gm" class="mt-6">
          <v-expansion-panel title="Campaign player access">
            <v-expansion-panel-text>
              <p class="mb-3">Ask a player to sign in with Discord and send you the Player ID shown on their Campaign Roster. Add it here to let them submit sheets and open Player Facing NPCs.</p>
              <v-form class="d-flex flex-wrap align-start" style="gap: 12px" @submit.prevent="admit">
                <v-text-field v-model.trim="playerId" label="Player ID" density="compact" variant="outlined" :disabled="working" />
                <v-btn type="submit" :disabled="working || !validUid || players.includes(playerId.toLowerCase())">Add player</v-btn>
              </v-form>
              <div v-for="id in players" :key="id" class="d-flex flex-wrap align-center my-2" style="gap: 12px">
                <code>{{ id }}</code>
                <v-btn size="small" variant="text" color="error" :disabled="working" @click="revoke(id)">Remove access</v-btn>
              </div>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  CampaignConflict, campaignStatusLabels, listCampaignEntries, listCampaignPlayers, listNpcLinks, playerMembership,
  setCampaignPlayer, setNpcLink, updateCampaignCharacter, type CampaignEntry, type ReviewStatus
} from '@/store/campaignRoster'

const props = defineProps<{ accountId: string; gm: boolean }>()
const emit = defineEmits<{ (e: 'open', id: string): void; (e: 'membership', admitted: boolean): void }>()
const { t, te } = useI18n()
const entries = ref<CampaignEntry[]>([])
const players = ref<string[]>([])
const association = ref<Record<string, string>>({})
const isMember = ref(false)
const ready = ref(false)
const loading = ref(true)
const working = ref(false)
const error = ref('')
const search = ref('')
const cult = ref<string | null>(null)
const filter = ref('all')
const associatedPc = ref<string | null>(null)
const playerId = ref('')
const validUid = computed(() => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(playerId.value))
const filters = [
  { title: 'All characters', value: 'all' }, { title: 'Awaiting review', value: 'submitted' },
  { title: 'All PCs', value: 'pcs' }, { title: 'Player Facing NPCs', value: 'facing' },
  { title: 'GM Only NPCs', value: 'private' }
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
  const { gm, accountId } = props
  try {
    const [rows, member, links, admitted] = await Promise.all([
      listCampaignEntries(), playerMembership(accountId), gm ? listNpcLinks() : [], gm ? listCampaignPlayers() : []
    ])
    if (current !== generation) return
    entries.value = rows
    isMember.value = member
    emit('membership', member)
    association.value = Object.fromEntries(links.map(link => [link.npc_id, link.pc_id]))
    players.value = admitted
    ready.value = true
  } catch {
    if (current !== generation) return
    ready.value = false
    entries.value = []
    error.value = 'Could not load the campaign roster.'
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
      ? 'This sheet changed since you opened the roster. Refresh it before trying again.' : message
  } finally {
    working.value = false
  }
}

const review = (row: CampaignEntry, review_status: ReviewStatus) => action(async () => {
  await updateCampaignCharacter(row, { review_status })
}, 'Could not update the review status.')

const changeVisibility = (row: CampaignEntry, player_facing: boolean) => {
  if (player_facing && !window.confirm(`Show the full regular sheet for ${row.character_name} to campaign players? Dossier and GM Notes remain private.`)) return
  return action(async () => { await updateCampaignCharacter(row, { player_facing }) }, 'Could not update visibility.')
}

const associate = (row: CampaignEntry, pcId: string | null) =>
  action(() => setNpcLink(row.id, pcId), 'Could not update the associated player character.')

const admit = () => {
  if (!validUid.value) return
  const uid = playerId.value.toLowerCase()
  return action(async () => {
    await setCampaignPlayer(uid, true)
    playerId.value = ''
  }, 'Could not add this player. Check that they have signed in and that the Player ID is correct.')
}

const revoke = (id: string) => {
  if (window.confirm('Remove this player’s campaign access? Their saved sheets will not be deleted.'))
    return action(() => setCampaignPlayer(id, false), 'Could not remove this player.')
}

watch(() => [props.accountId, props.gm], refresh, { immediate: true })
onUnmounted(() => { generation++ })
</script>

<style scoped>
.campaign-roster { max-width: 1200px; margin-inline: auto; }
.roster-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; }
</style>
