import { expect, test } from 'vitest'
import { HammerBlow } from '../../src/config/cults/judges/potentials'
import { ITEMS } from '../../src/config/items'
import localizedMessages from '../../src/config/messages'
import { modifierTranslations } from '../../src/config/messages/modifiers'

test('normalizes Réactivité to Reaction in English without changing French', () => {
  expect(JSON.stringify(localizedMessages.en)).not.toContain('Réactivité')
  expect(localizedMessages.en.culturesConceptsCults.hellveticsDescription).toContain('Reaction')
  expect(localizedMessages.fr.skills.reaction).toBe('Réactivité')
})

test('normalizes Distributor terminology to Dispenser in English', () => {
  expect(JSON.stringify(localizedMessages.en)).not.toMatch(/\bDistributors?\b/)
  expect(localizedMessages.en.ranks.solarDescription).toContain("Dispensers' generators")
  expect(localizedMessages.en.ranks.solarDescription).toContain("Dispenser's technology")
})

test('normalizes the Drives skill to Primal without changing ordinary prose', () => {
  const englishMessages = JSON.stringify(localizedMessages.en)

  expect(englishMessages).not.toMatch(/\bDrives\b/)
  expect(localizedMessages.en.potentials.artifactSenseDescription).toContain('INS+Primal')
  expect(localizedMessages.en.potentials.afterlifeDescription).toContain('Primal value')
  expect(localizedMessages.en.potentials.soulDrainDescription).toContain('Primal skill')
  expect(localizedMessages.en.potentials.dangerSenseDescription).toContain('wariness drives them')
})

test('uses Background terminology for the English game stat without changing ordinary origin prose', () => {
  const englishModifiers = Object.values(modifierTranslations).map(({ en }) => en).join('\n')

  expect(localizedMessages.en.messages.origins).toBe('Backgrounds')
  expect(localizedMessages.en.messages.originPoints).toBe('Background points')
  expect(englishModifiers).not.toMatch(/\bOrigins?\b/)
  expect(englishModifiers).toContain('Sacrifice (1) Background point')
  expect(localizedMessages.en.clans.shabathDescription).toContain('called the <b>Origin</b>')
  expect(localizedMessages.en.legacies.outlawDescription).toContain('Culture of origin')
})

test('Hammer Blow reduces Impact in the English details and modifier summary', () => {
  const description = localizedMessages.en.potentials.hammerBlowDescription
  const [modifier] = HammerBlow.modifiers
  const summary = modifierTranslations[modifier]?.en

  expect(description).toContain('Impact rating is reduced by (1) per Potential level')
  expect(summary).toContain('Impact rating is reduced by (1) per Hammer Blow level')
  expect(`${description} ${summary}`).not.toMatch(/\bShock\b/)
})

test('inventory uses Lead Bullet for the Flintlock Pistol caliber', () => {
  expect(ITEMS.find(({ id }) => id === 'pistolet-a-silex')?.caliber).toBe('Lead Bullet')
  expect(JSON.stringify(ITEMS)).not.toMatch(/\bballe en plomb\b/i)
})

test('uses Shutters and Renown throughout English messages and modifier summaries', () => {
  const english = localizedMessages.en
  const modifierSummaries = Object.values(modifierTranslations).map(({ en }) => en)

  expect(JSON.stringify([english, modifierSummaries])).not.toMatch(/\b(?:oblivioners?|fame)\b/i)
  expect(english.ranks.vultureDescription).toContain('Shutters are always on the lookout')
  expect(english.potentials.austerityDescription).toContain('the Renown background instead of Resources')
  expect(english.potentials.rebelDescription).toContain('current Renown value')
  expect(english.legacies.famous).toBe('Famous')
})
