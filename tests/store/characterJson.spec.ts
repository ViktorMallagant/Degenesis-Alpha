import { beforeEach, expect, test } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { parseCharacterJson, serializeCharacterJson } from '@/util/characterJson'
import { loadLocalDossier, storeLocalDossier } from '@/store/privateSheetLink'
import { useCharacterStore } from '@/store'
import { encodeSheetText } from '@/util/sheetFormatting'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

const dossier = { physicalDescription: 'Gray coat', personality: 'Reserved',
  biography: encodeSheetText('# Justitian\n\n- Grew up in **Stukov**', true) }

test('JSON handoff restores the three Dossier fields under the receiving account', () => {
  const store = useCharacterStore()
  store.setCharacterName('Test Character')
  const json = serializeCharacterJson(store.asCharacter, dossier)
  const parsed = parseCharacterJson(json)
  expect(parsed.dossier).toEqual(dossier)
  expect(parsed.sheet.name).toBe('Test Character')
  expect(parsed.sheet).not.toHaveProperty('dossier')

  storeLocalDossier(parsed.sheet.name, 'player-id', parsed.dossier!)
  store.loadCharacter(parsed.sheet, true)
  expect(loadLocalDossier(store.characterName, 'player-id')).toEqual(dossier)
  expect(loadLocalDossier(store.characterName, 'gm-id')).toBeNull()
  expect(JSON.parse(JSON.stringify(store.asCharacter))).not.toHaveProperty('dossier')
})

test('JSON preserves old sheets and does not export private notes or cloud metadata', () => {
  const store = useCharacterStore()
  store.setCharacterName('Legacy Character')
  const gmNotes = encodeSheetText('# Private content', true)
  const withMetadata = { ...store.asCharacter, owner_id: 'private owner', gmNotes,
    portraitOriginal: 'data:image/png;base64,AAA', dossier: { ...dossier, notes: gmNotes } }
  const imported = parseCharacterJson(JSON.stringify(withMetadata))
  const exported = JSON.parse(serializeCharacterJson(withMetadata, withMetadata.dossier))
  expect(exported.dossier).toEqual(dossier)
  expect(exported.portraitOriginal).toBe(withMetadata.portraitOriginal)
  for (const field of ['gmNotes', 'owner_id']) {
    expect(imported.sheet).not.toHaveProperty(field)
    expect(exported).not.toHaveProperty(field)
  }
  expect(parseCharacterJson(serializeCharacterJson(store.asCharacter, null)).dossier).toBeNull()
})
