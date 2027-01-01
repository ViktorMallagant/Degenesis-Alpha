<template>
  <v-app id="app">
    <div id="mainNavigation" class="doNotPrint">
      <v-navigation-drawer v-model="showNavigationDrawer" color="grey-darken-4" width="320" :class="{ 'nav-glitching': navGlitch }">
        <v-sheet v-if="!mobile" color="grey-darken-4" class="pa-4">
          <div class="logo">
            <v-img src="./logo_parasite.png" alt="Logo" class="logo-img" />
            <div class="appName label text-uppercase mt-2 text-grey">{{ appTagLine }}</div>
          </div>
        </v-sheet>
        <v-sheet color="grey-darken-4" class="pl-4"> </v-sheet>
        <v-divider></v-divider>
        <v-list>
          <DiscordAccount ref="discordAccount" />
          <v-list-item
            role="button"
            link
            @click="openCharactersGallery"
            :variant="charactersGalleryMode ? 'tonal' : 'plain'"
          >
            {{ $t('messages.characters') }}
            <template v-slot:prepend>
              <v-icon :icon="mdiAccountGroup"></v-icon>
            </template>
          </v-list-item>
          <v-list-item v-if="accountId" role="button" link @click="openCampaignRoster"
            :variant="campaignRosterMode ? 'tonal' : 'plain'" :prepend-icon="mdiCloudOutline">
            Cloud Roster
          </v-list-item>
          <v-divider class="mt-2 mb-2"></v-divider>
          <v-list-item role="button" link class="createNewCharacterButton">
            {{ $t('messages.createNewCharacter') }}
            <template v-slot:prepend>
              <v-icon :icon="mdiAccountPlusOutline"></v-icon>
            </template>
            <v-dialog
              v-model="createNewCharacterDialog"
              activator=".createNewCharacterButton"
              width="auto"
            >
              <v-card class="createNewCharacterDialog">
                <v-card-title>
                  {{ $t('messages.createNewCharacter') }}
                </v-card-title>
                <v-card-text>
                  <v-form @submit.prevent="createNewCharacter">
                    <v-text-field
                      v-model="newCharacterName"
                      :label="$t('messages.characterName')"
                    ></v-text-field>
                  </v-form>
                  <v-alert
                    variant="tonal"
                    :icon="mdiInformation"
                    color="warning"
                    v-if="characterExists(newCharacterName)"
                  >
                    {{ $t('messages.characterAlreadyExists') }}
                  </v-alert>
                </v-card-text>
                <v-card-actions>
                  <v-btn @click="createNewCharacterDialog = false">{{
                    $t('messages.cancel')
                  }}</v-btn>
                  <v-btn
                    :disabled="
                      newCharacterName.trim().length == 0 || characterExists(newCharacterName)
                    "
                    @click="createNewCharacter"
                  >
                    {{ $t('messages.createNewCharacter') }}
                  </v-btn>
                </v-card-actions>
              </v-card>
            </v-dialog>
          </v-list-item>
          <v-list-item role="button" link @click="triggerCharacterImport">
            {{ $t('messages.importCharacter') }}
            <template v-slot:prepend>
              <v-icon :icon="mdiImport"></v-icon>
            </template>
            <v-form ref="importForm" hidden>
              <v-file-input
                variant="outlined"
                :label="$t('messages.importCharacter')"
                ref="importFile"
                @change="importCharacter"
                accept="application/json"
              ></v-file-input>
            </v-form>
          </v-list-item>
          <v-list-item role="button" link @click="openNpcGenerator">
            {{ $t('messages.npcGenerator.navButton') }}
            <template v-slot:prepend>
              <v-icon :icon="mdiAccountQuestionOutline"></v-icon>
            </template>
          </v-list-item>
          <v-list-item role="button" link @click="openNameGenerator">
            {{ $t('messages.nameGenerator.navButton') }}
            <template v-slot:prepend>
              <v-icon :icon="mdiTagTextOutline"></v-icon>
            </template>
          </v-list-item>
          <v-list-item
            link
            href="https://viktormallagant.github.io/Degenesis-Lorebook/"
          >
            Lorebook
            <template v-slot:prepend>
              <v-icon :icon="mdiBookOpenVariant"></v-icon>
            </template>
          </v-list-item>
          <v-list-item
            link
            href="https://viktormallagant.github.io/Degenesis-Lorebook/timeline/"
          >
            Timeline
            <template v-slot:prepend>
              <v-icon :icon="mdiClockOutline"></v-icon>
            </template>
          </v-list-item>
        </v-list>
        <template v-slot:append>
          <v-list-item :title="$t('messages.preferences.label')" role="button" link class="py-4">
            <template v-slot:prepend>
              <v-icon :icon="mdiCogOutline"></v-icon>
            </template>
            <v-dialog v-model="showPreferencesDialog" activator="parent" width="auto">
              <v-card>
                <v-card-title>{{ $t('messages.preferences.label') }}</v-card-title>
                <v-card-text>
                  <AppPreferences></AppPreferences>
                </v-card-text>
                <v-card-actions>
                  <v-btn @click="showPreferencesDialog = !showPreferencesDialog">
                    {{ $t('messages.close') }}
                  </v-btn>
                </v-card-actions>
              </v-card>
            </v-dialog>
          </v-list-item>
          <v-divider></v-divider>
          <v-list-item class="pa-4 pt-0 text-grey-darken-2">
            <span class="text-caption">
              This page is a community creation for the tabletop role playing game
              <a href="https://degenesis.com">Degenesis®</a>. Degenesis® is a trademark of
              <a href="https://sixmorevodka.com">SIXMOREVODKA® Studio GmbH</a>. All rights
              reserved. This page is not affiliated with SIXMOREVODKA Studio GmbH.
            </span>
            <br />
            <br />
            <a href="https://github.com/ViktorMallagant/Degenesis-Alpha" target="_blank">Source code</a>
          </v-list-item>
        </template>
      </v-navigation-drawer>
      <v-app-bar color="grey-darken-4" v-if="$vuetify.display.mdAndDown" :elevation="2">
        <template v-slot:prepend>
          <v-app-bar-nav-icon
            @click="showNavigationDrawer = !showNavigationDrawer"
          ></v-app-bar-nav-icon>
          <v-img id="appBarIcon" class="ml-3 mr-5" src="/logo_red.svg" alt="Logo" />
        </template>
      </v-app-bar>
    </div>
    <v-main v-if="linkedCloudId">
      <div class="pa-4 pa-md-7">
        <v-alert v-if="cloudLinkError" type="error" variant="tonal" class="mb-3">{{ cloudLinkError }}</v-alert>
        <v-alert v-else-if="!accountReady || accountId" type="info" variant="tonal">Opening cloud character…</v-alert>
        <v-alert v-else type="info" variant="tonal" class="mb-3">Sign in with Discord to open this cloud character.</v-alert>
        <v-btn v-if="accountReady && !accountId" color="primary" :disabled="discordAccount?.busy ?? true"
          @click="discordAccount?.signIn()">{{ $t('messages.discordAccount.signIn') }}</v-btn>
        <template v-if="cloudLinkError && accountId">
          <v-btn variant="tonal" class="me-2" @click="openCloudCharacter(linkedCloudId)">Retry</v-btn>
          <v-btn variant="text" @click="openCampaignRoster">Back to roster</v-btn>
        </template>
      </div>
    </v-main>
    <v-main v-else-if="campaignRosterMode && accountId">
      <CampaignRoster :key="accountId" :account-id="accountId" :gm="isCampaignGm" @open="openCloudCharacter" />
    </v-main>
    <v-main v-else-if="charactersGalleryMode" class="bg-grey-darken-4">
      <CharactersTab
        :characters="appStore.getStoredCharacters"
        :active-character-name="store.characterName"
        @load="loadCharacterFromGallery"
        @delete="deleteCharacter"
        @create-new="openCreateNewDialog"
        @import="triggerCharacterImport"
        @export-character="exportLocalCharacter"
      />
    </v-main>
    <v-main v-else-if="nameGeneratorMode" class="bg-grey-darken-4">
      <NameGeneratorTab />
    </v-main>
    <v-main v-else-if="npcGeneratorMode" class="bg-grey-lighten-3">
      <v-tabs v-model="npcTab" bg-color="grey-darken-3">
        <v-tab value="detailed">{{ $t('messages.npcGenerator.detailedTitle') }}</v-tab>
        <v-tab value="simple">{{ $t('messages.npcGenerator.simpleTitle') }}</v-tab>
      </v-tabs>
      <v-window v-model="npcTab">
        <v-window-item value="detailed">
          <NpcGeneratorTab></NpcGeneratorTab>
        </v-window-item>
        <v-window-item value="simple">
          <NpcSimpleGeneratorTab></NpcSimpleGeneratorTab>
        </v-window-item>
      </v-window>
    </v-main>
    <v-main
      v-else-if="store.characterName.length > 0"
      :class="[tab == 'sheet' ? 'bg-grey-lighten-3' : '']"
    >
      <div v-if="accountId && !openedFromShare && (!isSharedView || cloudEntry)" class="px-4 py-2 bg-grey-darken-4 d-flex flex-wrap align-center" style="gap: 8px">
        <template v-if="cloudEntry">
          <span class="mr-2">{{ cloudLabel }}</span>
          <v-btn size="small" variant="text" @click="openCampaignRoster" :disabled="cloudBusy">Back to roster</v-btn>
          <v-btn size="small" variant="tonal" @click="copyCloudCharacterLink">Copy character link</v-btn>
          <template v-if="canEditCloud">
            <v-btn size="small" variant="tonal" @click="saveCloud(false)" :disabled="!cloudDirty || cloudBusy">Save to cloud</v-btn>
            <span v-if="cloudDirty" class="text-caption" role="status">Unsaved changes</span>
            <span v-else class="text-caption" role="status">Saved to cloud</span>
          </template>
          <v-btn v-if="canSubmitSavedDraft" size="small" color="primary" @click="saveCloud(true)" :disabled="cloudBusy">
            Submit saved draft for GM approval
          </v-btn>
          <template v-if="canEditCloud">
            <v-switch v-for="{ key, label } in campaignLifecycle" :key="key" :label="label"
              :model-value="cloudEntry[key] === true" :disabled="cloudBusy" hide-details density="compact"
              color="primary" @update:model-value="value => saveCloudStatus(key, value === true)" />
          </template>
          <template v-else>
            <template v-for="{ key, label } in campaignLifecycle" :key="key">
              <v-chip v-if="cloudEntry[key]" size="small">{{ label }}</v-chip>
            </template>
          </template>
        </template>
        <template v-else>
          <v-btn size="small" color="primary" @click="copyToCloud(false, true)" :disabled="cloudBusy">Submit for GM approval</v-btn>
          <v-btn v-if="isCampaignGm" size="small" variant="tonal" @click="copyToCloud(false)" :disabled="cloudBusy">Save PC draft to cloud</v-btn>
          <v-btn v-if="isCampaignGm" size="small" variant="outlined" @click="copyToCloud(true)" :disabled="cloudBusy">Save as GM-only NPC</v-btn>
          <span class="text-caption">Your local copy stays in the gallery.</span>
        </template>
      </div>
      <v-tabs v-model="tab" bg-color="grey-darken-3" show-arrows>
        <v-tab value="edit">{{ publishedView ? 'Main Sheet' : $t('messages.editCharacter') }}</v-tab>
        <v-tab v-if="!publishedView || cloudEntry?.show_inventory" value="sheet">{{ $t('messages.characterSheet') }}</v-tab>
        <v-tab v-if="!publishedView || cloudEntry?.show_cult_relationships" value="cult-relationships">{{ $t('messages.cultRelationships.title') }}</v-tab>
        <v-tab v-if="!publishedView || cloudEntry?.show_other" value="other">{{ $t('messages.other.title') }}</v-tab>
        <v-tab v-if="canOpenGmDossier || showRosterDossier" value="dossier">{{ $t('messages.privateSheet.dossier') }}</v-tab>
        <v-tab v-if="privateSheetOwner" value="gm-notes">{{ $t('messages.privateSheet.gm-notes') }}</v-tab>
      </v-tabs>
      <v-window v-model="tab">
        <v-window-item value="edit">
          <Editor :can-download-character="canDownloadCharacter" @export-character="exportActiveCharacter" />
        </v-window-item>
        <v-window-item v-if="!publishedView || cloudEntry?.show_inventory" value="sheet">
          <div class="bg-grey-lighten-3">
            <Sheet :readonly="isSharedView" />
          </div>
        </v-window-item>
        <v-window-item v-if="!publishedView || cloudEntry?.show_cult_relationships" value="cult-relationships">
          <CultRelationshipsTab :readonly="isSharedView" />
        </v-window-item>
        <v-window-item v-if="!publishedView || cloudEntry?.show_other" value="other">
          <OtherTab :readonly="isSharedView" />
        </v-window-item>
        <v-window-item v-if="canOpenGmDossier || showRosterDossier" value="dossier">
          <PrivateCharacterSheet v-if="canOpenGmDossier && privateSheetOwner"
            :key="JSON.stringify([privateSheetOwner, cloudEntry?.id ?? store.characterName])"
            kind="dossier" :owner-id="privateSheetOwner" :character-name="store.characterName"
            :cloud-character-id="cloudEntry?.id" :dossier-public="cloudEntry?.player_facing"
            :dossier-on-roster="!!cloudEntry?.is_npc" :dossier-fallback="cloudEntry ? cloudDossier : localDossier" />
          <RosterDossier v-else :key="JSON.stringify([accountId, cloudEntry?.id ?? store.characterName])"
            :model-value="cloudEntry ? cloudDossier : localDossier" :gm-view="!!privateSheetOwner"
            :editable="cloudEntry ? canEditCloud && !cloudEntry.is_npc : showLocalDossier"
            :local="!cloudEntry" @update:model-value="editRosterDossier" />
        </v-window-item>
        <v-window-item v-if="privateSheetOwner" value="gm-notes">
          <PrivateCharacterSheet :key="JSON.stringify([privateSheetOwner, cloudEntry?.id ?? store.characterName])"
            kind="gm-notes" :owner-id="privateSheetOwner" :character-name="store.characterName" :cloud-character-id="cloudEntry?.id" />
        </v-window-item>
      </v-window>
    </v-main>
    <div v-else class="bg-grey-darken-4">
      <IntroPage></IntroPage>
    </div>
    <v-snackbar v-model="cloudMessageVisible" :color="cloudMessageError ? 'error' : 'green-darken-2'" timeout="6500">
      {{ cloudMessage }}
    </v-snackbar>
    <v-snackbar v-model="ownCharSnackbar" timeout="6000" color="blue-darken-2">
      C'est ta propre fiche — elle s'est ouverte depuis ta sauvegarde locale.
    </v-snackbar>
    <v-overlay
      v-model="showOverlay"
      persistent
      class="align-center justify-center bg-grey-darken-4"
    >
      <v-card color="grey-darken-4">
        <v-card-text>
          <div class="logo d-flex justify-center mt-3 mb-6">
            <div>
              <v-img src="/degenesis_red.png" alt="Logo" />
              <div class="appName label text-uppercase mt-3" style="font-size: 2em;">{{ appTagLine }}</div>
            </div>
          </div>
          <v-form @submit="checkPassword" class="passwordForm" style="width: 100%;">
            <v-text-field
              :error="showPasswordWarning"
              :label="$t('messages.password')"
              v-model="password"
              type="password"
            ></v-text-field>
            <div class="d-flex justify-center">
              <v-btn type="submit">{{ $t('messages.enter') }}</v-btn>
            </div>
          </v-form>
        </v-card-text>
      </v-card>
    </v-overlay>
  </v-app>
  <SplashScreen v-if="!initialCloudId" />
  <TrigLawOverlay />
  <MesmerizedOverlay />
</template>

<script setup lang="ts">
import IntroPage from '@/components/IntroPage.vue'
import TrigLawOverlay from '@/components/TrigLawOverlay.vue'
import MesmerizedOverlay from '@/components/MesmerizedOverlay.vue'
import SplashScreen from '@/components/SplashScreen.vue'
import AppPreferences from '@/components/AppPreferences.vue'
import Sheet from '@/components/InventoryTab.vue'
import NpcGeneratorTab from '@/components/NpcGeneratorTab.vue'
import NpcSimpleGeneratorTab from '@/components/NpcSimpleGeneratorTab.vue'
import NameGeneratorTab from '@/components/NameGeneratorTab.vue'
import CharactersTab from '@/components/CharactersTab.vue'
import DiscordAccount from '@/components/DiscordAccount.vue'
import CultRelationshipsTab from '@/components/CultRelationshipsTab.vue'
import OtherTab from '@/components/OtherTab.vue'
import PrivateCharacterSheet from '@/components/PrivateCharacterSheet.vue'
import RosterDossier from '@/components/RosterDossier.vue'
import CampaignRoster from '@/components/CampaignRoster.vue'
import { useCampaignGm } from '@/auth/useCampaignGm'
import { getCloudCopyId, getPrivateSheetId, loadLocalDossier, storeLocalDossier } from '@/store/privateSheetLink'
import { appendDossierPages } from '@/util/dossierPdf'
import { CampaignConflict, CampaignSheetTooLarge, campaignLifecycle, campaignStatusLabels, createCampaignCharacter, getCampaignCharacter, getLinkedCampaignCharacter,
  isRosterStatusSetupError, normalizeCloudSheet, loadGmDossier, normalizeDossier, updateCampaignCharacter,
  type CampaignCharacter, type CampaignEntry, type CampaignLifecycleFlag, type Dossier } from '@/store/campaignRoster'
import config from '@/config'
import { useCharacterStore } from '@/store'
import type { Character } from '@/store/character'
import { ITEMS } from '@/config/items'
import browserStorage from '@/store/browserStorage'
import {
  mdiAccountGroup,
  mdiAccountPlusOutline,
  mdiAccountQuestionOutline,
  mdiBookOpenVariant,
  mdiClockOutline,
  mdiCloudOutline,
  mdiCogOutline,
  mdiImport,
  mdiInformation,
  mdiTagTextOutline
} from '@mdi/js'
import { ref, computed, watch, provide, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDisplay, useTheme } from 'vuetify'
import type { VFileInput, VForm } from 'vuetify/components'
import Editor from './components/EditorTab.vue'
import { decodeCharacter } from '@/util/share'
import { clearCloudCharacterLink, cloudCharacterLink, readCloudCharacterId } from '@/util/cloudCharacterLink'
import { downloadCharacterJson, parseCharacterJson, serializeCharacterJson, snapshotCharacterJsonFields } from '@/util/characterJson'
import { useApplicationStore } from './store/application'
import { ranksByCult } from '@/config/cults/cults'

const store = useCharacterStore()
const appStore = useApplicationStore()

const isSharedView = ref(false)
provide('isSharedView', isSharedView)
const ownCharSnackbar = ref(false)
const incomingShare = new URLSearchParams(window.location.hash.slice(1))
const openedFromShare = ref(incomingShare.has('bb') || incomingShare.has('view'))
const accountId = ref<string | null>(null)
const accountReady = ref(false)
const discordAccount = ref<InstanceType<typeof DiscordAccount> | null>(null)
const initialCloudId = readCloudCharacterId()
const linkedCloudId = ref(initialCloudId)
const cloudLinkError = ref('')
const localDossierOwner = computed(() => accountId.value ?? 'offline')
const gmUserId = useCampaignGm(accountId, accountReady)
const isCampaignGm = computed(() => !!accountId.value && gmUserId.value === accountId.value)
const cloudEntry = ref<CampaignEntry | null>(null)
const cloudDossier = ref<Dossier>(normalizeDossier(null))
const localDossier = ref<Dossier>(normalizeDossier(null))
const dossierBaseline = ref('')
const publishedView = computed(() => !!cloudEntry.value && cloudEntry.value.owner_id === null)
const cloudBaseline = ref('')
const cloudBusy = ref(false)
const cloudMessageVisible = ref(false)
const cloudMessage = ref('')
const cloudMessageError = ref(false)
const canEditCloud = computed(() => !!cloudEntry.value && isCampaignGm.value && !publishedView.value)
provide('isReadOnlyRoster', computed(() => !!cloudEntry.value && !canEditCloud.value))
const canDownloadCharacter = computed(() => {
  const entry = cloudEntry.value
  if (!entry) return true
  return !!accountId.value && (canEditCloud.value || (!entry.is_npc && entry.owner_id === accountId.value))
})
const canSubmitSavedDraft = computed(() => !!accountId.value && cloudEntry.value?.owner_id === accountId.value &&
  !cloudEntry.value.is_npc && cloudEntry.value.review_status === 'draft')
const cloudDirty = computed(() => canEditCloud.value && (JSON.stringify(store.asCharacter) !== cloudBaseline.value ||
  (!cloudEntry.value?.is_npc && JSON.stringify(cloudDossier.value) !== dossierBaseline.value)))
const cloudLabel = computed(() => {
  const row = cloudEntry.value
  if (!row) return ''
  if (row.is_npc) return row.player_facing ? 'Cloud · Player Facing NPC' : 'Cloud · GM Only NPC'
  return `Cloud · ${campaignStatusLabels[row.review_status]}`
})
provide('isCloudCharacter', computed(() => !!cloudEntry.value))
const privateSheetOwner = computed(() =>
  isCampaignGm.value && !openedFromShare.value && !publishedView.value && (cloudEntry.value || !isSharedView.value) ? gmUserId.value : null)
const canOpenGmDossier = computed(() => !!privateSheetOwner.value &&
  (!cloudEntry.value || (cloudEntry.value.is_npc && cloudEntry.value.owner_id === privateSheetOwner.value)))
const showLocalDossier = computed(() => !cloudEntry.value && !isSharedView.value && !openedFromShare.value)
const showRosterDossier = computed(() => !!cloudEntry.value || showLocalDossier.value)

function localDossierFor(name: string, owner: string): Dossier | null {
  return loadLocalDossier(name, owner) ?? (owner !== 'offline' ? loadLocalDossier(name, 'offline') : null)
}

async function localExportDossier(name: string, owner: string | null, gm: string | null) {
  const local = localDossierFor(name, owner ?? 'offline')
  return owner && gm === owner ? (await loadGmDossier(getPrivateSheetId(name), owner)) ?? local : local
}

async function cloudExportDossier(entry: CampaignEntry, owner: string | null) {
  const dossier = normalizeDossier(cloudDossier.value)
  if (canEditCloud.value && entry.is_npc && owner && entry.owner_id === owner) {
    return (await loadGmDossier(entry.id, owner)) ?? dossier
  }
  return dossier
}

async function exportLocalCharacter(sheet: Character) {
  const owner = accountId.value
  const gm = gmUserId.value
  const snapshot = snapshotCharacterJsonFields(sheet)
  try {
    const dossier = await localExportDossier(snapshot.name, owner, gm)
    if (accountId.value === owner && gmUserId.value === gm) downloadCharacterJson(snapshot.name, serializeCharacterJson(snapshot, dossier))
  } catch {
    notifyCloud('Could not export the JSON with its Dossier. Please retry so the file does not leave it out.', true)
  }
}

async function exportActiveCharacter() {
  const exportToken = characterExportToken()
  if (exportToken === null) return
  const entry = cloudEntry.value
  if (!entry) {
    if (!isSharedView.value) await exportLocalCharacter(store.asCharacter)
    return
  }
  const owner = accountId.value
  const snapshot = snapshotCharacterJsonFields(store.asCharacter)
  try {
    const dossier = await cloudExportDossier(entry, owner)
    if (characterExportToken() === exportToken) {
      downloadCharacterJson(snapshot.name, serializeCharacterJson(snapshot, dossier))
    }
  } catch {
    notifyCloud('Could not export the JSON with its Dossier. Please retry so the file does not leave it out.', true)
  }
}

watch([localDossierOwner, () => store.characterName, showLocalDossier], ([owner, name, local]) => {
  localDossier.value = normalizeDossier(null)
  if (owner && name && local) {
    try {
      localDossier.value = localDossierFor(name, owner) ?? normalizeDossier(null)
    } catch {
      notifyCloud('Could not read the local Dossier.', true)
    }
  }
})

function editRosterDossier(dossier: Dossier) {
  if (cloudEntry.value) {
    if (canEditCloud.value && !cloudEntry.value.is_npc) cloudDossier.value = dossier
  } else if (showLocalDossier.value) {
    try {
      storeLocalDossier(store.characterName, localDossierOwner.value, dossier)
      localDossier.value = dossier
    } catch {
      notifyCloud('Could not save the Dossier in this browser.', true)
    }
  }
}

function notifyCloud(message: string, error = false) {
  cloudMessage.value = message
  cloudMessageError.value = error
  cloudMessageVisible.value = true
}

async function copyCloudCharacterLink() {
  if (!cloudEntry.value) return
  const url = cloudCharacterLink(cloudEntry.value.id)
  try {
    await navigator.clipboard.writeText(url)
    notifyCloud('Character link copied.')
  } catch {
    window.prompt('Copy the character link', url)
  }
}

onMounted(async () => {
  if (linkedCloudId.value) return
  const bbKey = incomingShare.get('bb')
  const viewParam = incomingShare.get('view')

  try {
    let parsed: Character | null = null

    if (bbKey) {
      const res = await fetch(`https://bytebin.lucko.me/${bbKey}`)
      if (res.ok) parsed = JSON.parse(await res.text()) as Character
    } else if (viewParam) {
      parsed = await decodeCharacter(viewParam) as Character
    }

    if (parsed?.storageVersion === 'v1' && openedFromShare.value && !cloudEntry.value) {
      if (browserStorage.characterIsStored(parsed.name)) {
        // C'est la fiche de l'utilisateur courant — ouvrir depuis le local
        const local = browserStorage.loadCharacter(parsed.name)
        if (local) {
          isSharedView.value = false
          store.loadCharacter(local)
        }
        ownCharSnackbar.value = true
      } else {
        // Marquer AVANT le chargement pour que le watch ne stocke pas ce personnage partagé
        isSharedView.value = true
        store.loadCharacter(parsed, true)
      }
      tab.value = 'edit'
    }
  } catch (e) {
    console.error('Failed to load shared character', e)
  }
})
const i18n = useI18n()
const theme = useTheme()

// Expose globals for the standalone rank-tree.js and fill-pdf.js scripts.
// Done in App.vue (always mounted) rather than AppPreferences (lazy dialog).
// Note: window.__i18n (the instance, with .global.t) is exposed in main.ts.
;(window as any).__charStore = store
;(window as any).__getRanks = (cult: any, clan: any) => ranksByCult(cult, clan)
;(window as any).__items = ITEMS

// Restore persisted theme
const _savedTheme = localStorage.getItem('parasite-theme')
if (_savedTheme === 'light' || _savedTheme === 'dark') {
  theme.global.name.value = _savedTheme
}

/*
Show a password overlay if the beta password has been set. This doesn't need to really prevent access.
It exists to prevent Impressumspflicht and DSGVO violations.
 */
const password = ref('')
const showOverlay = ref(config.password != undefined && !browserStorage.loadHasUnlockedBeta())
const showPasswordWarning = ref(false)
const checkPassword = (e: any) => {
  e.preventDefault()
  if (password.value == config.password) {
    browserStorage.storeHasUnlockedBeta()
    showOverlay.value = false
  } else {
    showPasswordWarning.value = true
  }
}

const tagLineIndex = ref(Math.floor(Math.random() * config.appTagLinesByLocale.fr.length))
const appTagLine = computed(() => {
  const locale = i18n.locale.value as keyof typeof config.appTagLinesByLocale
  const lines = config.appTagLinesByLocale[locale] || config.appTagLinesByLocale.fr
  return lines[tagLineIndex.value] ?? lines[0]
})

const tab = ref('')
watch([privateSheetOwner, canOpenGmDossier, showRosterDossier], ([owner, gmDossier, dossier]) => {
  if ((tab.value === 'gm-notes' && !owner) || (tab.value === 'dossier' && !gmDossier && !dossier)) tab.value = 'edit'
})

const navGlitch = ref(false)
setInterval(() => {
  navGlitch.value = true
  setTimeout(() => {
    tagLineIndex.value = Math.floor(Math.random() * config.appTagLinesByLocale.fr.length)
    navGlitch.value = false
  }, 600)
}, 60000)
provide('currentTab', tab)

// persist state whenever it changes
watch(
  () => store.$state,
  (state) => {
    // we can't sensibly persist characters without a name, as the name is the storage key
    if (state.characterName && state.characterName.length > 0 && !isSharedView.value && !cloudEntry.value) {
      browserStorage.storeCharacter(store.asCharacter)
      appStore.refresh()
    }
  },
  { deep: true }
)

const newCharacterName = ref('')
const createNewCharacterDialog = ref(false)
const createNewCharacter = () => {
  const newName = newCharacterName.value.trim()
  if (!characterExists(newName) && canLeaveCloud()) {
    clearCloud()
    setUtilityMode(null)
    isSharedView.value = false
    openedFromShare.value = false
    store.$reset()
    store.setCharacterName(newName)
    browserStorage.storeCharacter(store.asCharacter)
    createNewCharacterDialog.value = false
    newCharacterName.value = ''
    // close the navigation in case we're on a mobile breakpoint
    showNavigationDrawer.value = !mobile.value
  }
}

const characterExists = browserStorage.characterIsStored

type UtilityMode = 'characters' | 'npc' | 'name' | 'campaign' | null
const utilityMode = ref<UtilityMode>(null)
const charactersGalleryMode = computed(() => utilityMode.value === 'characters')
const npcGeneratorMode = computed(() => utilityMode.value === 'npc')
const nameGeneratorMode = computed(() => utilityMode.value === 'name')
const campaignRosterMode = computed(() => utilityMode.value === 'campaign')
const npcTab = ref('detailed')

// Invalidate pending downloads when the account, sheet, or permission changes.
let exportGeneration = 0
watch([accountId, isCampaignGm, canDownloadCharacter, showLocalDossier, utilityMode, linkedCloudId, () => cloudEntry.value?.id, () => store.characterName],
  () => { exportGeneration++ }, { flush: 'sync' })

function characterExportToken(): number | null {
  return canDownloadCharacter.value && !linkedCloudId.value && utilityMode.value === null && store.characterName ? exportGeneration : null
}

async function appendExportDossier(pdf: Parameters<typeof appendDossierPages>[0], token: number, locale: 'en' | 'fr') {
  if (characterExportToken() !== token) return
  const name = store.characterName
  const owner = accountId.value
  const entry = cloudEntry.value
  const dossier = entry ? await cloudExportDossier(entry, owner)
    : showLocalDossier.value ? await localExportDossier(name, owner, gmUserId.value) : null
  if (dossier && characterExportToken() === token) {
    await appendDossierPages(pdf, name, dossier, field => i18n.t(`messages.privateSheet.${field}`, {}, { locale }))
  }
}

// The standalone PDF script uses this for its buttons and async download handlers.
;(window as any).__characterExportToken = characterExportToken
;(window as any).__appendExportDossier = appendExportDossier
;(window as any).__currentTab = tab

const setUtilityMode = (mode: UtilityMode) => {
  linkedCloudId.value = null
  clearCloudCharacterLink()
  utilityMode.value = mode
}

function canLeaveCloud() {
  return !cloudBusy.value && (!cloudDirty.value || window.confirm('Leave this sheet without saving your cloud changes?'))
}

function clearCloud() {
  if (cloudEntry.value) store.$reset()
  cloudEntry.value = null
  cloudDossier.value = normalizeDossier(null)
  dossierBaseline.value = ''
  cloudBaseline.value = ''
}

function showCloudCharacter(entry: CampaignEntry, sheet: Character, dossier?: Dossier) {
  // Set the cloud identity before touching the store to keep cloud data out of the local gallery.
  cloudEntry.value = entry
  cloudDossier.value = normalizeDossier(dossier)
  dossierBaseline.value = JSON.stringify(cloudDossier.value)
  openedFromShare.value = false
  isSharedView.value = !canEditCloud.value
  try {
    store.loadCharacter(sheet, true)
    cloudBaseline.value = JSON.stringify(store.asCharacter)
  } catch (error) {
    clearCloud()
    throw error
  }
  tab.value = 'edit'
  utilityMode.value = null
  showNavigationDrawer.value = !mobile.value
}

const cloudError = (error: unknown) => error instanceof CampaignConflict
  ? 'This sheet changed on another device or in the GM dashboard. Reopen it from the roster before saving again.'
  : error instanceof CampaignSheetTooLarge ? 'The sheet is too large for cloud storage. Try a smaller portrait.'
    : 'Could not complete the cloud operation. Check your campaign access and try again.'

async function rosterDossierFor(entry: CampaignCharacter, user: string): Promise<Dossier | undefined> {
  if (!entry.is_npc && !entry.rosterDossierSaved && entry.owner_id === user && gmUserId.value === user) {
    const gmDossier = await loadGmDossier(entry.id, user)
    if (gmUserId.value === user) return gmDossier ?? entry.dossier
  }
  return entry.dossier
}

async function openCloudCharacter(target: CampaignEntry | string) {
  const user = accountId.value
  if (!user || cloudBusy.value) return
  const fromLink = typeof target === 'string'
  const isCurrent = () => accountId.value === user &&
    (fromLink ? linkedCloudId.value === target : campaignRosterMode.value && !linkedCloudId.value)
  const reportError = (message: string) => {
    if (!isCurrent()) return
    if (fromLink) cloudLinkError.value = message
    else notifyCloud(message, true)
  }
  cloudLinkError.value = ''
  cloudBusy.value = true
  try {
    const entry = fromLink ? await getLinkedCampaignCharacter(target)
      : await getCampaignCharacter(target.id, target.owner_id === null)
    if (!isCurrent()) return
    if (!entry) return reportError('This sheet is unavailable to your account.')
    const dossier = await rosterDossierFor(entry, user)
    if (!isCurrent()) return
    showCloudCharacter(entry, entry.sheet, dossier)
    if (fromLink) linkedCloudId.value = null
  } catch (error) {
    reportError(cloudError(error))
  } finally {
    cloudBusy.value = false
  }
}

async function copyToCloud(npc: boolean, submit = false) {
  const user = accountId.value
  if (!user || (!isCampaignGm.value && (!submit || npc)) || cloudBusy.value || isSharedView.value || cloudEntry.value) return
  cloudBusy.value = true
  try {
    const sheet = normalizeCloudSheet(store.asCharacter)
    const id = getCloudCopyId(sheet.name, user, isCampaignGm.value)
    const existing = await getCampaignCharacter(id)
    if (accountId.value !== user) return
    if (existing) {
      if (existing.owner_id !== user || existing.is_npc !== npc) {
        return notifyCloud(npc && existing.owner_id === user && !existing.is_npc
          ? 'This character is already in the Cloud Roster as a PC. Use Manage as NPC on its card to convert it without duplicating it.'
          : 'This local character already has a different cloud copy. Open it from the Cloud Roster.', true)
      }
      const dossier = await rosterDossierFor(existing, user)
      if (accountId.value !== user) return
      if (submit && existing.review_status !== 'draft') {
        showCloudCharacter(existing, existing.sheet, dossier)
        return notifyCloud('This character is already in the roster. Ask the GM to make changes to the submitted sheet.')
      }
      if (submit) {
        if (!window.confirm('Submit the existing cloud draft as saved? Your local copy stays unchanged.')) return
        const submitted = await updateCampaignCharacter(existing, { review_status: 'submitted' })
        if (accountId.value !== user) return
        showCloudCharacter(submitted, existing.sheet, dossier)
        return notifyCloud('Submitted for GM approval.')
      }
      if (!window.confirm('A cloud copy already exists. Open it without replacing it with your local edits?')) return
      showCloudCharacter(existing, existing.sheet, dossier)
    } else {
      if (submit && !window.confirm('Submit this character for GM approval? Only a GM can change the roster copy after submission.')) return
      const draft = loadLocalDossier(sheet.name, user)
      const dossier = (isCampaignGm.value ? await loadGmDossier(id, user) : null) ??
        draft ?? loadLocalDossier(sheet.name, 'offline') ?? normalizeDossier(null)
      if (accountId.value !== user) return
      const created = await createCampaignCharacter(id, user, sheet, npc, submit, dossier)
      if (accountId.value !== user) return
      showCloudCharacter(created, sheet, dossier)
      notifyCloud(submit ? 'Submitted for GM approval. Your local copy is unchanged.' : 'Saved to the campaign roster. Your local copy is unchanged.')
    }
  } catch (error) {
    if (accountId.value === user) notifyCloud(cloudError(error), true)
  } finally {
    cloudBusy.value = false
  }
}

async function saveCloud(submit: boolean) {
  const entry = cloudEntry.value
  const user = accountId.value
  if (!entry || !user || cloudBusy.value || (submit ? !canSubmitSavedDraft.value : !cloudDirty.value)) return
  cloudBusy.value = true
  const baseline = JSON.stringify(store.asCharacter)
  const dossierSnapshot = normalizeDossier(cloudDossier.value)
  const sheet = JSON.parse(baseline) as Character
  try {
    if (submit && !window.confirm('Submit for GM approval? Only a GM can edit this sheet after submission.')) return
    if ((entry.player_facing || entry.pc_player_facing) && !window.confirm('Save these changes to the published sheet?')) return
    const data = { sheet, ...(!entry.is_npc ? { roster_dossier: dossierSnapshot } : {}) }
    const updated = await updateCampaignCharacter(entry, submit
      ? { ...(canEditCloud.value && cloudDirty.value ? data : {}), review_status: 'submitted' }
      : data)
    if (accountId.value !== user || cloudEntry.value?.id !== entry.id) return
    cloudEntry.value = updated
    cloudBaseline.value = baseline
    dossierBaseline.value = JSON.stringify(dossierSnapshot)
    notifyCloud(submit ? 'Submitted for GM review.' : 'Saved to the campaign roster.')
  } catch (error) {
    if (accountId.value === user) notifyCloud(cloudError(error), true)
  } finally {
    cloudBusy.value = false
  }
}

async function saveCloudStatus(flag: CampaignLifecycleFlag, value: boolean) {
  const entry = cloudEntry.value
  const user = accountId.value
  if (!entry || !user || !canEditCloud.value || cloudBusy.value || !!entry[flag] === value) return
  cloudBusy.value = true
  try {
    const updated = await updateCampaignCharacter(entry, { [flag]: value })
    if (accountId.value !== user || !canEditCloud.value || cloudEntry.value?.id !== entry.id) return
    cloudEntry.value = updated
    notifyCloud('Character status saved to the roster.')
  } catch (error) {
    if (accountId.value === user && canEditCloud.value) notifyCloud(isRosterStatusSetupError(error)
      ? 'Apply the Cloud Roster status upgrade in Supabase before changing a character’s status.'
      : cloudError(error), true)
  } finally {
    cloudBusy.value = false
  }
}

function openCampaignRoster() {
  if (!canLeaveCloud()) return
  clearCloud()
  setUtilityMode('campaign')
  showNavigationDrawer.value = !mobile.value
}

watch(accountId, (user) => {
  cloudMessageVisible.value = false
  clearCloud()
  linkedCloudId.value = readCloudCharacterId()
  cloudLinkError.value = ''
  if (linkedCloudId.value) return
  if (user && !openedFromShare.value && !store.characterName && utilityMode.value === null) setUtilityMode('campaign')
  else if (!user && campaignRosterMode.value) setUtilityMode(null)
}, { flush: 'sync' })

watch([accountReady, accountId, linkedCloudId, cloudBusy], ([ready, user, id, busy]) => {
  if (ready && user && id && !busy && !cloudLinkError.value) void openCloudCharacter(id)
})

watch(isCampaignGm, (gm) => {
  if (!gm && cloudEntry.value && !publishedView.value) {
    clearCloud()
    if (accountId.value) setUtilityMode('campaign')
  }
})

watch(canEditCloud, (editable) => {
  if (cloudEntry.value) isSharedView.value = !editable
})

function warnAboutCloudChanges(event: BeforeUnloadEvent) {
  if (!cloudDirty.value && !cloudBusy.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnAboutCloudChanges))
onUnmounted(() => window.removeEventListener('beforeunload', warnAboutCloudChanges))

const openNpcGenerator = () => {
  if (!canLeaveCloud()) return
  clearCloud()
  setUtilityMode('npc')
  showNavigationDrawer.value = !mobile.value
}

const openNameGenerator = () => {
  if (!canLeaveCloud()) return
  clearCloud()
  setUtilityMode('name')
  showNavigationDrawer.value = !mobile.value
}

const openCharactersGallery = () => {
  if (!canLeaveCloud()) return
  clearCloud()
  setUtilityMode('characters')
  showNavigationDrawer.value = !mobile.value
}

const loadCharacterFromGallery = (characterName: string) => {
  const character = browserStorage.loadCharacter(characterName)
  if (character && canLeaveCloud()) {
    clearCloud()
    isSharedView.value = false
    openedFromShare.value = false
    store.loadCharacter(character)
    setUtilityMode(null)
  }
  showNavigationDrawer.value = !mobile.value
}

const deleteCharacter = (characterName: string) => {
  browserStorage.deleteCharacter(characterName)
  if (store.characterName === characterName) {
    store.$reset()
  }
  appStore.refresh()
}

const openCreateNewDialog = () => {
  createNewCharacterDialog.value = true
}

const importForm = ref<VForm>()
const importFile = ref<VFileInput>()
const triggerCharacterImport = () => {
  importFile.value?.click()
}
const importCharacter = async () => {
  if (importFile.value && importFile.value.files && importFile.value.files.length == 1) {
    try {
      const { sheet, dossier } = parseCharacterJson(await importFile.value.files[0].text())
      if (!canLeaveCloud()) return
      if (dossier && characterExists(sheet.name) && !window.confirm(
        `A local character named ${sheet.name} already exists. Replace the local sheet and import this Dossier? The Cloud Roster and GM Notes will not change.`
      )) return
      if (dossier) storeLocalDossier(sheet.name, localDossierOwner.value, dossier)
      clearCloud()
      setUtilityMode(null)
      isSharedView.value = false
      openedFromShare.value = false
      store.loadCharacter(sheet, true)
      if (dossier) {
        localDossier.value = dossier
        tab.value = 'dossier'
      }
      showNavigationDrawer.value = !mobile.value
    } catch {
      notifyCloud('Could not import this character JSON. Check the file and try again.', true)
    } finally {
      importForm.value?.reset()
    }
  } else {
    console.warn('File upload failed')
  }
}

const { mobile } = useDisplay()
const showNavigationDrawer = ref(!mobile.value)
const showPreferencesDialog = ref(false)

const storedLocale = browserStorage.loadLocale()
if (storedLocale) {
  i18n.locale.value = storedLocale
}

const storedDisplayTranslatedLabels = browserStorage.loadDisplayTranslatedLabels()
if (storedDisplayTranslatedLabels) {
  store.displayTranslatedLabels = storedDisplayTranslatedLabels
}
</script>
<style scoped>

#app {
  font-size: 12pt;
}
.appName {
  letter-spacing: 0.4em;
}

#appBarIcon {
  width: 4em;
}

a {
  color: #616161;
}

.createNewCharacterDialog {
  width: 30em;
  max-width: calc(100vw - 24px);
}

.passwordForm {
  width: 20em;
}

.logo-img {
  max-height: 6em;
  aspect-ratio: 2;
  margin-left: -50px;
}
</style>

<style>
.v-theme--dark .v-overlay__scrim {
  background: #000000 !important;
  opacity: 0.72 !important;
}

.nav-glitching {
  animation: nav-glitch 0.6s steps(1) forwards !important;
}

@keyframes nav-glitch {
  0%   { transform: translate(0, 0);    filter: none; }
  10%  { transform: translate(-4px, 0); filter: hue-rotate(90deg) brightness(1.4); clip-path: inset(15% 0 70% 0); }
  20%  { transform: translate(3px, 0);  filter: none; clip-path: inset(0); }
  30%  { transform: translate(-6px, 2px); filter: hue-rotate(180deg) brightness(1.6); clip-path: inset(55% 0 20% 0); }
  40%  { transform: translate(0, 0);    filter: none; clip-path: inset(0); }
  50%  { transform: translate(5px, -2px); filter: hue-rotate(270deg) saturate(3); clip-path: inset(30% 0 50% 0); }
  60%  { transform: translate(-3px, 0); filter: none; clip-path: inset(0); }
  70%  { transform: translate(4px, 1px);  filter: brightness(1.8) contrast(1.5); clip-path: inset(80% 0 5% 0); }
  80%  { transform: translate(0, 0);    filter: none; clip-path: inset(0); }
  90%  { transform: translate(-2px, 0); filter: hue-rotate(45deg); }
  100% { transform: translate(0, 0);    filter: none; clip-path: inset(0); }
}
</style>
