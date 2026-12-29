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
          <DiscordAccount />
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
    <v-main v-if="campaignRosterMode && accountId">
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
      :class="[tab == 'sheet' ? 'bg-grey-lighten-3' : '', isSharedView ? 'shared-view-mode' : '']"
    >
      <div v-if="accountId && !openedFromShare && (!isSharedView || cloudEntry)" class="px-4 py-2 bg-grey-darken-4 d-flex flex-wrap align-center" style="gap: 8px">
        <template v-if="cloudEntry">
          <span class="mr-2">{{ cloudLabel }}</span>
          <v-btn size="small" variant="text" @click="openCampaignRoster" :disabled="cloudBusy">Back to roster</v-btn>
          <template v-if="canEditCloud">
            <v-btn size="small" variant="tonal" @click="saveCloud(false)" :disabled="!cloudDirty || cloudBusy">Save to cloud</v-btn>
            <span v-if="cloudDirty" class="text-caption" role="status">Unsaved changes</span>
          </template>
          <v-btn v-if="canSubmitSavedDraft" size="small" color="primary" @click="saveCloud(true)" :disabled="cloudBusy">
            Submit saved draft for GM approval
          </v-btn>
        </template>
        <template v-else>
          <v-btn size="small" color="primary" @click="copyToCloud(false, true)" :disabled="cloudBusy">Submit for GM approval</v-btn>
          <v-btn v-if="isCampaignGm" size="small" variant="tonal" @click="copyToCloud(false)" :disabled="cloudBusy">Save PC draft to cloud</v-btn>
          <v-btn v-if="isCampaignGm" size="small" variant="outlined" @click="copyToCloud(true)" :disabled="cloudBusy">Save as GM-only NPC</v-btn>
          <span class="text-caption">Your local copy stays in the gallery.</span>
        </template>
      </div>
      <v-tabs v-model="tab" bg-color="grey-darken-3" show-arrows>
        <v-tab value="edit">{{ publishedNpcView ? 'Main Sheet' : $t('messages.editCharacter') }}</v-tab>
        <v-tab v-if="!publishedNpcView || cloudEntry?.show_inventory" value="sheet">{{ $t('messages.characterSheet') }}</v-tab>
        <v-tab v-if="!publishedNpcView || cloudEntry?.show_cult_relationships" value="cult-relationships">{{ $t('messages.cultRelationships.title') }}</v-tab>
        <v-tab v-if="!publishedNpcView || cloudEntry?.show_other" value="other">{{ $t('messages.other.title') }}</v-tab>
        <v-tab v-if="canOpenGmDossier || publishedDossier" value="dossier">{{ $t('messages.privateSheet.dossier') }}</v-tab>
        <v-tab v-if="privateSheetOwner" value="gm-notes">{{ $t('messages.privateSheet.gm-notes') }}</v-tab>
      </v-tabs>
      <v-window v-model="tab">
        <v-window-item value="edit">
          <Editor> </Editor>
        </v-window-item>
        <v-window-item v-if="!publishedNpcView || cloudEntry?.show_inventory" value="sheet">
          <div class="bg-grey-lighten-3">
            <Sheet :readonly="!!cloudEntry && isSharedView" />
          </div>
        </v-window-item>
        <v-window-item v-if="!publishedNpcView || cloudEntry?.show_cult_relationships" value="cult-relationships">
          <CultRelationshipsTab :readonly="isSharedView" />
        </v-window-item>
        <v-window-item v-if="!publishedNpcView || cloudEntry?.show_other" value="other">
          <OtherTab :readonly="isSharedView" />
        </v-window-item>
        <template v-if="privateSheetOwner">
          <v-window-item v-for="kind in privateSheetKinds" :key="kind" :value="kind">
            <PrivateCharacterSheet
              v-if="kind === 'gm-notes' || canOpenGmDossier"
              :key="JSON.stringify([privateSheetOwner, cloudEntry?.id ?? store.characterName])"
              :kind="kind"
              :owner-id="privateSheetOwner"
              :character-name="store.characterName"
              :cloud-character-id="cloudEntry?.id"
              :dossier-public="kind === 'dossier' && cloudEntry?.player_facing === true"
              :dossier-on-roster="kind === 'dossier' && !!cloudEntry?.is_npc"
            />
          </v-window-item>
        </template>
        <v-window-item v-else-if="publishedDossier" value="dossier">
          <section class="pa-4 mx-auto" style="max-width: 920px">
            <h1 class="text-h5 mb-4">{{ $t('messages.privateSheet.dossier') }}</h1>
            <div v-for="field in dossierFields" :key="field" class="mb-5">
              <h2 class="text-subtitle-1 font-weight-bold">{{ $t(`messages.privateSheet.${field}`) }}</h2>
              <p style="white-space: pre-wrap; overflow-wrap: anywhere">{{ publishedDossier[field] || '—' }}</p>
            </div>
          </section>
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
  <SplashScreen />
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
import CampaignRoster from '@/components/CampaignRoster.vue'
import { useCampaignGm } from '@/auth/useCampaignGm'
import { getCloudCopyId } from '@/store/privateSheetLink'
import { CampaignConflict, CampaignSheetTooLarge, campaignStatusLabels, createCampaignCharacter, getCampaignCharacter, normalizeCloudSheet,
  updateCampaignCharacter, type CampaignEntry, type Dossier } from '@/store/campaignRoster'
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
const gmUserId = useCampaignGm(accountId)
const isCampaignGm = computed(() => !!accountId.value && gmUserId.value === accountId.value)
const cloudEntry = ref<CampaignEntry | null>(null)
const publishedDossier = ref<Dossier | null>(null)
const dossierFields = ['physicalDescription', 'personality', 'biography'] as const
const publishedNpcView = computed(() => !!cloudEntry.value?.is_npc && cloudEntry.value.owner_id === null)
const cloudBaseline = ref('')
const cloudBusy = ref(false)
const cloudMessageVisible = ref(false)
const cloudMessage = ref('')
const cloudMessageError = ref(false)
const canEditCloud = computed(() => !!cloudEntry.value && isCampaignGm.value && !publishedNpcView.value)
const canSubmitSavedDraft = computed(() => !!accountId.value && cloudEntry.value?.owner_id === accountId.value &&
  !cloudEntry.value.is_npc && cloudEntry.value.review_status === 'draft')
const cloudDirty = computed(() => canEditCloud.value && JSON.stringify(store.asCharacter) !== cloudBaseline.value)
const cloudLabel = computed(() => {
  const row = cloudEntry.value
  if (!row) return ''
  if (row.is_npc) return row.player_facing ? 'Cloud · Player Facing NPC' : 'Cloud · GM Only NPC'
  return `Cloud · ${campaignStatusLabels[row.review_status]}`
})
provide('isCloudCharacter', computed(() => !!cloudEntry.value))
const privateSheetKinds = ['dossier', 'gm-notes'] as const
const privateSheetOwner = computed(() =>
  isCampaignGm.value && !openedFromShare.value && !publishedNpcView.value && (cloudEntry.value || !isSharedView.value) ? gmUserId.value : null)
const canOpenGmDossier = computed(() => !!privateSheetOwner.value &&
  (!cloudEntry.value?.is_npc || cloudEntry.value.owner_id === privateSheetOwner.value))

function notifyCloud(message: string, error = false) {
  cloudMessage.value = message
  cloudMessageError.value = error
  cloudMessageVisible.value = true
}

onMounted(async () => {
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
        store.loadCharacter(parsed)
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
watch([privateSheetOwner, canOpenGmDossier, publishedDossier], ([owner, gmDossier, dossier]) => {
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
;(window as any).__currentTab = tab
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

const setUtilityMode = (mode: UtilityMode) => {
  utilityMode.value = mode
}

function canLeaveCloud() {
  return !cloudBusy.value && (!cloudDirty.value || window.confirm('Leave this sheet without saving your cloud changes?'))
}

function clearCloud() {
  if (cloudEntry.value) store.$reset()
  cloudEntry.value = null
  publishedDossier.value = null
  cloudBaseline.value = ''
}

function showCloudCharacter(entry: CampaignEntry, sheet: Character, dossier?: Dossier) {
  // Set the cloud identity before touching the store to keep cloud data out of the local gallery.
  cloudEntry.value = entry
  publishedDossier.value = dossier ?? null
  openedFromShare.value = false
  isSharedView.value = !canEditCloud.value
  try {
    store.loadCharacter(sheet)
    cloudBaseline.value = JSON.stringify(store.asCharacter)
  } catch (error) {
    clearCloud()
    throw error
  }
  tab.value = 'edit'
  setUtilityMode(null)
  showNavigationDrawer.value = !mobile.value
}

const cloudError = (error: unknown) => error instanceof CampaignConflict
  ? 'This sheet changed on another device or in the GM dashboard. Reopen it from the roster before saving again.'
  : error instanceof CampaignSheetTooLarge ? 'The sheet is too large for cloud storage. Try a smaller portrait.'
    : 'Could not complete the cloud operation. Check your campaign access and try again.'

async function openCloudCharacter(row: CampaignEntry) {
  const user = accountId.value
  if (!user || cloudBusy.value) return
  cloudBusy.value = true
  try {
    const entry = await getCampaignCharacter(row.id, row.is_npc && !isCampaignGm.value)
    if (accountId.value !== user || !campaignRosterMode.value) return
    if (!entry) return notifyCloud('This sheet is no longer available to your account.', true)
    showCloudCharacter(entry, entry.sheet, entry.dossier)
  } catch (error) {
    if (accountId.value === user) notifyCloud(cloudError(error), true)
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
      if (submit && existing.review_status !== 'draft') {
        showCloudCharacter(existing, existing.sheet)
        return notifyCloud('This character is already in the roster. Ask the GM to make changes to the submitted sheet.')
      }
      if (submit) {
        if (!window.confirm('Submit the existing cloud draft as saved? Your local copy stays unchanged.')) return
        const submitted = await updateCampaignCharacter(existing, { review_status: 'submitted' })
        if (accountId.value !== user) return
        showCloudCharacter(submitted, existing.sheet)
        return notifyCloud('Submitted for GM approval.')
      }
      if (!window.confirm('A cloud copy already exists. Open it without replacing it with your local edits?')) return
      showCloudCharacter(existing, existing.sheet)
    } else {
      if (submit && !window.confirm('Submit this character for GM approval? Only a GM can change the roster copy after submission.')) return
      const created = await createCampaignCharacter(id, user, sheet, npc, submit)
      if (accountId.value !== user) return
      showCloudCharacter(created, sheet)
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
  const sheet = JSON.parse(baseline) as Character
  try {
    if (submit && !window.confirm('Submit for GM approval? Only a GM can edit this sheet after submission.')) return
    if (entry.is_npc && entry.player_facing && !window.confirm('Save these changes to the published sheet?')) return
    const updated = await updateCampaignCharacter(entry, submit
      ? { ...(canEditCloud.value && cloudDirty.value ? { sheet } : {}), review_status: 'submitted' }
      : { sheet })
    if (accountId.value !== user || cloudEntry.value?.id !== entry.id) return
    cloudEntry.value = updated
    cloudBaseline.value = baseline
    notifyCloud(submit ? 'Submitted for GM review.' : 'Saved to the campaign roster.')
  } catch (error) {
    if (accountId.value === user) notifyCloud(cloudError(error), true)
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
  if (user && !openedFromShare.value && !store.characterName && utilityMode.value === null) setUtilityMode('campaign')
  else if (!user && campaignRosterMode.value) setUtilityMode(null)
}, { flush: 'sync' })

watch(isCampaignGm, (gm) => {
  if (!gm && cloudEntry.value && !publishedNpcView.value && (cloudEntry.value.is_npc || cloudEntry.value.owner_id !== accountId.value)) {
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

;(window as any).__charactersGalleryMode = charactersGalleryMode
;(window as any).__npcGeneratorMode = npcGeneratorMode
;(window as any).__nameGeneratorMode = nameGeneratorMode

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
    const content = await importFile.value.files[0].text()
    try {
      const parsed: Character = JSON.parse(content)
      if (parsed && parsed.storageVersion === 'v1' && canLeaveCloud()) {
        clearCloud()
        setUtilityMode(null)
        isSharedView.value = false
        openedFromShare.value = false
        store.loadCharacter(parsed)
        importForm.value?.reset()
        showNavigationDrawer.value = !mobile.value
      } else {
        console.warn('Invalid storage version: ', parsed.storageVersion)
      }
    } catch (e) {
      console.error(e)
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
<style>
/* Block all editing in shared view — global so it reaches child components */
.shared-view-mode .box,
.shared-view-mode .v-field,
.shared-view-mode .v-selection-control,
.shared-view-mode .v-slider {
  pointer-events: none !important;
}
</style>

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
