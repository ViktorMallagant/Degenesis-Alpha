import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { expect, test, vi } from 'vitest'
import PrivateCharacterSheet from '@/components/PrivateCharacterSheet.vue'
import RosterDossier from '@/components/RosterDossier.vue'
import SheetTextEditor from '@/components/SheetTextEditor.vue'
import SheetTextPreview from '@/components/SheetTextPreview.vue'
import { decodeSheetText, encodeSheetText } from '@/util/sheetFormatting'

const database = vi.hoisted(() => {
  const rows = new Map<string, Record<string, string>>()
  const upsert = vi.fn(async ({ sheet_type, content }: { sheet_type: string; content: Record<string, string> }) => {
    rows.set(sheet_type, content)
    return { error: null }
  })
  return { rows, upsert, from: vi.fn() }
})
vi.mock('@/auth/supabase', () => ({ supabase: { from: database.from } }))

const components = {
  VBtn: { template: '<button><slot /></button>' },
  VForm: { template: '<form><slot /></form>' },
  VAlert: { template: '<div><slot /></div>' },
  VProgressLinear: { template: '<div />' }
}
const global = { components, mocks: { $t: (key: string) => key.split('.').pop() } }

function findButton(wrapper: VueWrapper, label: string) {
  const button = wrapper.findAll('button').find(el => el.text() === label)
  if (!button) throw new Error(`Missing button: ${label}`)
  return button
}

test('toolbar edits the selection and previews it while legacy punctuation and paragraph breaks stay literal', async () => {
  const original = 'Walked in **silence**\n\n# Old heading\n- old list\nFound a relic.'
  const value = ref(original)
  const wrapper = mount(defineComponent({
    setup: () => () => h(SheetTextEditor, {
      modelValue: value.value, label: 'Biography', rows: 5,
      'onUpdate:modelValue': newValue => { value.value = newValue }
    })
  }), { global })
  const field = wrapper.get('textarea')
  const start = original.indexOf('Found')
  field.element.setSelectionRange(start, start + 5)
  await findButton(wrapper, 'bold').trigger('click')
  expect(decodeSheetText(value.value).formatted).toBe(true)
  await findButton(wrapper, 'preview').trigger('click')
  const preview = wrapper.get('.sheet-text-preview')
  expect(preview.get('strong').text()).toBe('Found')
  expect(preview.element.textContent).toBe(original)
  expect(preview.find('h3').exists()).toBe(false)
  expect(preview.find('li').exists()).toBe(false)
  await findButton(wrapper, 'preview').trigger('click')
  expect(wrapper.get('textarea').element.value).not.toContain('#!degenesis-format-v1')
  wrapper.unmount()
})

test('read-only Dossiers render headings, emphasis and both list types using fixed HTML elements', () => {
  const biography = encodeSheetText('# Ruins\n\n- **Scout**\n- _Scholar_\n2. Report\n\n<img src=x> <script>hidden</script>', true)
  const wrapper = mount(RosterDossier, {
    props: { modelValue: { physicalDescription: '**literal**\n\nSecond line.', personality: '', biography },
      local: false, editable: false }, global
  })
  expect(wrapper.get('h3').text()).toBe('Ruins')
  expect(wrapper.get('ul strong').text()).toBe('Scout')
  expect(wrapper.get('ul em').text()).toBe('Scholar')
  expect(wrapper.get('ol li').attributes('value')).toBe('2')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.find('script').exists()).toBe(false)
  expect(wrapper.find('textarea').exists()).toBe(false)
  expect(wrapper.text()).toContain('<img src=x> <script>hidden</script>')
  expect(wrapper.findAll('.sheet-text-preview')[0].element.textContent).toBe('**literal**\n\nSecond line.')
  wrapper.unmount()
})

test('GM Notes save and reload as formatted text only through their private sheet type', async () => {
  database.rows.clear()
  database.rows.set('gm-notes', { notes: 'Secret plan\n\nSecond paragraph' })
  database.rows.set('dossier', { biography: 'Public bio' })
  database.upsert.mockClear()
  database.from.mockImplementation(() => {
    let type = ''
    const query = {
      select: () => query,
      eq: (key: string, value: string) => {
        if (key === 'sheet_type') type = value
        return query
      },
      maybeSingle: async () => ({ data: { content: database.rows.get(type) }, error: null }),
      upsert: database.upsert
    }
    return query
  })
  const props = { kind: 'gm-notes' as const, characterName: 'Ori', ownerId: 'gm', cloudCharacterId: 'ori' }
  const editor = mount(PrivateCharacterSheet, { props, global })
  await flushPromises()
  editor.get('textarea').element.setSelectionRange(0, 11)
  await findButton(editor, 'heading').trigger('click')
  await editor.get('form').trigger('submit')
  await flushPromises()
  expect(database.from).toHaveBeenCalledWith('character_gm_sheets')
  expect(database.upsert).toHaveBeenCalledTimes(1)
  expect(database.upsert).toHaveBeenCalledWith({
    owner_id: 'gm', character_id: 'ori', sheet_type: 'gm-notes',
    content: { notes: encodeSheetText('# Secret plan\n\nSecond paragraph', true) }
  })
  expect(database.rows.get('dossier')).toEqual({ biography: 'Public bio' })
  editor.unmount()

  const reopened = mount(PrivateCharacterSheet, { props, global })
  await flushPromises()
  await findButton(reopened, 'preview').trigger('click')
  expect(reopened.getComponent(SheetTextPreview).get('h3').text()).toBe('Secret plan')
  expect(reopened.text()).toContain('Second paragraph')
  reopened.unmount()
})
