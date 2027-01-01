import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, test, vi } from 'vitest'
import { ref } from 'vue'
import { createVuetify } from 'vuetify'
import EditorTab from '@/components/EditorTab.vue'
import CampaignRoster from '@/components/CampaignRoster.vue'
import RosterPortrait from '@/components/RosterPortrait.vue'
import { i18n } from '@/i18n'
import { useCharacterStore } from '@/store'
import { listCampaignEntries, listNpcLinks, loadCampaignPortrait, normalizeCloudSheet, type CampaignEntry } from '@/store/campaignRoster'

vi.mock('@/store/campaignRoster', async () => ({
  ...await vi.importActual<typeof import('@/store/campaignRoster')>('@/store/campaignRoster'),
  listCampaignEntries: vi.fn(),
  listNpcLinks: vi.fn(),
  loadCampaignPortrait: vi.fn()
}))

const vuetify = createVuetify()
const empty = { template: '<div />' }
const components = Object.fromEntries([
  'VAlert', 'VBtn', 'VCard', 'VCardActions', 'VCardText', 'VCardTitle', 'VCheckbox', 'VCol', 'VContainer',
  'VDialog', 'VDivider', 'VExpandTransition', 'VForm', 'VIcon', 'VList', 'VListItem', 'VRow',
  'VSheet', 'VSlider', 'VSnackbar', 'VTextField', 'VToolbar', 'VTooltip'
].map(name => [name, empty]))

test('a player’s own read-only roster sheet omits the shared-link Legacy warning', async () => {
  const pinia = createPinia()
  const store = useCharacterStore(pinia)
  const isCloudCharacter = ref(true)
  i18n.global.locale.value = 'en'
  store.loadCharacter(normalizeCloudSheet({
    storageVersion: 'v1', name: 'Ori', attributes: [], skills: [], origins: [],
    legacies: [['patron', 1]], editorMode: 'softLimits'
  }), true)
  const wrapper = shallowMount(EditorTab, {
    props: { canDownloadCharacter: true },
    global: {
      plugins: [pinia, vuetify, i18n],
      components,
      provide: { isSharedView: ref(true), isCloudCharacter },
      stubs: { VAlert: { template: '<aside><slot /></aside>' } }
    }
  })
  expect(wrapper.text()).not.toContain('legacy acquired without meeting the requirements')
  isCloudCharacter.value = false
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toContain('"Patron" legacy acquired without meeting the requirements.')
  wrapper.unmount()
})

test.each([true, false])('the roster filters independent character statuses (GM: %s)', async (gm) => {
  const row: CampaignEntry = { id: 'ori', owner_id: 'owner', character_name: 'Ori', cult: null,
    is_npc: false, player_facing: false, review_status: 'approved', revision: 1, updated_at: 'now' }
  vi.mocked(listCampaignEntries).mockResolvedValue([
    row,
    { ...row, id: 'mia', character_name: 'Mia', is_inactive: true },
    { ...row, id: 'noa', character_name: 'Noa', is_deceased: true },
    { ...row, id: 'sam', character_name: 'Sam', is_inactive: true, is_deceased: true }
  ])
  vi.mocked(listNpcLinks).mockResolvedValue([])
  const slot = { template: '<div><slot /></div>' }
  const wrapper = mount(CampaignRoster, {
    props: { accountId: 'owner', gm },
    global: {
      plugins: [i18n],
      stubs: { RosterPortrait: true },
      components: {
        ...components,
        VSpacer: empty, VChip: empty, VSwitch: empty, VCard: slot, VCardText: slot,
        VSelect: {
          props: ['label', 'items', 'modelValue'],
          emits: ['update:modelValue'],
          template: `<select :aria-label="label" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)">
            <option v-for="item in items" :key="item.value" :value="item.value">{{ item.title }}</option>
          </select>`
        }
      }
    }
  })
  await flushPromises()
  const names = () => wrapper.findAll('.roster-name').map(name => name.text())
  const filter = wrapper.get('select[aria-label="Character status"]')

  expect(names()).toEqual(['Ori'])
  await filter.setValue('is_inactive')
  expect(names()).toEqual(['Mia', 'Sam'])
  await filter.setValue('is_deceased')
  expect(names()).toEqual(['Noa', 'Sam'])
  await filter.setValue('active')
  expect(names()).toEqual(['Ori'])
  wrapper.unmount()
})

test('the card crop control is independent of opening a sheet and can be disabled for players', async () => {
  const entry: CampaignEntry = { id: 'ori', owner_id: 'owner', character_name: 'Ori', cult: null,
    is_npc: false, player_facing: false, review_status: 'approved', revision: 1, updated_at: 'now' }
  vi.mocked(loadCampaignPortrait).mockResolvedValue('data:image/png;base64,AAAA')
  const wrapper = shallowMount(RosterPortrait, {
    props: { entry, disabled: false, canCrop: true },
    global: { components, stubs: { VBtn: { template: '<button><slot /></button>' } } }
  })
  await flushPromises()
  const label = '[aria-label="Crop card portrait for Ori"]'
  await wrapper.get(label).trigger('click')
  expect(wrapper.emitted('crop')).toHaveLength(1)
  expect(wrapper.emitted('open')).toBeUndefined()
  await wrapper.setProps({ canCrop: false })
  expect(wrapper.find(label).exists()).toBe(false)
  wrapper.unmount()
})
