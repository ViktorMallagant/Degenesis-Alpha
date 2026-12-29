import { normalizeDossier, type Dossier } from '@/store/campaignRoster'
import type { Character } from '@/store/character'

// File exports are deliberate handoffs. Keep this payload out of public share
// links and allowlist the fields so imported metadata cannot leak back out.
const sheetFields = [
  'storageVersion', 'name', 'culture', 'concept', 'cult', 'rank', 'attributes', 'skills', 'origins',
  'potentials', 'legacies', 'age', 'gender', 'height', 'weight', 'editorMode', 'clan', 'experience',
  'portrait', 'portraitOriginal', 'portraitFiche', 'inventory', 'resourceMode', 'manualLC',
  'legacyChoices', 'sidewinderOldCultName', 'mentalPowerChoice', 'mentalResistanceChoice', 'giftedBonuses',
  'imposteurCultName', 'renegadeCultNames', 'cultRelationships', 'other', 'statusSoftSelections',
  'statusPermanentSporeInfestations'
] as const satisfies readonly (keyof Character)[]

export function serializeCharacterJson(sheet: Character, dossier: Dossier | null): string {
  const data: Record<string, unknown> = Object.fromEntries(sheetFields.map(field => [field, sheet[field]]))
  if (dossier) data.dossier = normalizeDossier(dossier)
  return JSON.stringify(data, null, 2)
}

export function snapshotCharacterJsonFields(sheet: Character): Character {
  return JSON.parse(serializeCharacterJson(sheet, null)) as Character
}

export function parseCharacterJson(text: string): { sheet: Character; dossier: Dossier | null } {
  const value = JSON.parse(text)
  if (!value || value.storageVersion !== 'v1' || typeof value.name !== 'string' || !value.name.trim() ||
    ![value.attributes, value.skills, value.origins].every(Array.isArray)) {
    throw new Error('Invalid character JSON')
  }
  const sheet = Object.fromEntries(sheetFields.map(field => [field, value[field]])) as unknown as Character
  const dossier = value.dossier && typeof value.dossier === 'object' && !Array.isArray(value.dossier)
    ? normalizeDossier(value.dossier) : null
  return { sheet, dossier }
}

export function downloadCharacterJson(name: string, json: string): void {
  const stem = name.trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'character'
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${stem}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
