import { expect, test } from 'vitest'
import { Clans } from '../../src/config/cults/clanners/clans'
import { Cults, ranksByCult } from '../../src/config/cults/cults'
import { Famulancer, Registrar, Surgeon, VillageDoctor } from '../../src/config/cults/spitalians/ranks'
import { Origins, Skills } from '../../src/config/properties'
import { eligibleRanks } from '../../src/config/ranks'

const identity = (key: string) => key
const skillValues = (value: number) => Object.values(Skills).map(skill => skill.withValue(value))
const originValues = (value: number) => Object.values(Origins).map(origin => origin.withValue(value))

const trees = [
  ...Object.values(Cults).filter(cult => cult !== Cults.Clanners)
    .map(cult => ({ name: cult.name, cult, clan: undefined })),
  ...Object.values(Clans).map(clan => ({ name: clan.name, cult: Cults.Clanners, clan }))
]

test.each(trees)('$name checklist matches eligibility for every rank', ({ cult, clan }) => {
  const ranks = ranksByCult(cult, clan)
  expect(ranks.length).toBeGreaterThan(0)
  for (const [skill, origin, age] of [[1, 0, 25], [5, 3, 60], [8, 4, 61], [12, 6, 65]]) {
    const skills = skillValues(skill)
    const origins = originValues(origin)
    const context = { age }
    const eligible = eligibleRanks(cult, skills, origins, clan, context)
    for (const rank of ranks) {
      const missing = rank.missingPrerequisites(skills, origins, eligible, context, identity)
      expect(missing.length === 0, rank.name).toBe(eligible.has(rank))
    }
  }
})

test('one eligible parent clears its alternatives, and extra rank requirements are listed separately', () => {
  const skills = skillValues(12)
  const origins = [Origins.allies.withValue(5), Origins.renown.withValue(4), Origins.secrets.withValue(4)]
  const eligible = eligibleRanks(Cults.Spitalians, skills, origins)
  expect(eligible.has(Surgeon)).toBe(true)
  expect(Registrar.missingPrerequisites(skills, origins, eligible, {}, identity)).toEqual([])
  expect(VillageDoctor.missingPrerequisites([], [], new Set(), {}, identity)).toEqual(['ranks.famulancer'])
  expect(VillageDoctor.missingPrerequisites([], [], new Set([Famulancer]), {}, identity)).toEqual([])
})
