import { runInNewContext } from 'node:vm'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import script from '../../public/rank-tree.js?raw'
import config from '../../src/config'
import { ranksByCult } from '../../src/config/cults/cults'
import localizedMessages from '../../src/config/messages'
import { EditorMode } from '../../src/config/modes'
import { Attributes, Origins, Skills } from '../../src/config/properties'
import { useCharacterStore } from '../../src/store'

function translate(key: string) {
  const [group, entry] = key.split('.')
  const messages = localizedMessages.en as Record<string, Record<string, string>>
  return messages[group]?.[entry] ?? key
}

let observer: MutationObserver | undefined

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  document.body.innerHTML = '<div class="rank-tree-mount"></div>'
})

afterEach(() => {
  observer?.disconnect()
  document.body.replaceChildren()
  vi.useRealTimers()
})

function installTree(store: ReturnType<typeof useCharacterStore>) {
  runInNewContext(script, {
    window: { __charStore: store, __getRanks: ranksByCult, __t: translate, innerWidth: 1024 },
    document,
    MutationObserver: class extends MutationObserver {
      constructor(callback: MutationCallback) {
        super(callback)
        observer = this
      }
    },
    requestAnimationFrame: (callback: () => void) => setTimeout(callback, 0),
    setTimeout,
    clearTimeout
  })
}

function openRank(name: string) {
  const badge = document.querySelector<HTMLElement>(`[data-rank="${name}"]`)!
  badge.dispatchEvent(new MouseEvent('mouseenter'))
  vi.advanceTimersByTime(500)
  return badge
}

function checklist() {
  return [...document.querySelectorAll('.rank-tip-missing li')].map(item => item.textContent)
}

test.each([EditorMode.Default, EditorMode.Free])('Spitalian rank checklists update in %s without reopening the tooltip', async mode => {
  const store = useCharacterStore()
  store.setCult(config.cults.Spitalians)
  store.setEditorMode(mode)
  installTree(store)

  const badge = openRank('orderly')
  expect(document.querySelector('.rank-tip.show .rank-tip-missing')).not.toBeNull()
  expect(checklist()).toEqual(['INT+Medicine >= 4', 'BOD+Stamina >= 4'])
  expect(badge.classList.contains('disabled')).toBe(true)

  store.setAttribute(Attributes.intellect, 2)
  store.setSkill(Skills.medicine, 2)
  await nextTick()
  expect(checklist()).toEqual(['BOD+Stamina >= 4'])
  expect(badge.classList.contains('disabled')).toBe(true)

  store.setAttribute(Attributes.body, 2)
  store.setSkill(Skills.stamina, 2)
  await nextTick()
  expect(document.querySelector('.rank-tip.show')).not.toBeNull()
  expect(document.querySelector('.rank-tip-missing')).toBeNull()
  expect(badge.classList.contains('eligible')).toBe(true)
  expect(document.querySelector('[data-rank="orderly"]')).toBe(badge)

  store.setSkill(Skills.stamina, 1)
  await nextTick()
  expect(checklist()).toEqual(['BOD+Stamina >= 4'])
})

test('a clan rank checklist tracks age and unlocks the rank when the age is met', async () => {
  const store = useCharacterStore()
  store.setCult(config.cults.Clanners)
  store.setClan(config.clans.Stukov)
  store.setEditorMode(EditorMode.Free)
  Object.values(Attributes).forEach(attribute => store.setAttribute(attribute, 6))
  for (const skill of [Skills.crafting, Skills.arts, Skills.conduct, Skills.force,
    Skills.toughness, Skills.cunning, Skills.leadership, Skills.legends]) {
    store.setSkill(skill, 6)
  }
  for (const origin of [Origins.authority, Origins.network, Origins.resources]) {
    store.setOrigin(origin, 6)
  }
  store.setAge('60')
  installTree(store)

  const badge = openRank('stukov-partisan')
  expect(checklist()).toEqual(['Age > 60'])
  store.setAge('61')
  await nextTick()
  expect(checklist()).toEqual([])
  expect(badge.classList.contains('eligible')).toBe(true)
  badge.click()
  expect(store.rank.name).toBe('stukov-partisan')
  store.setAge('60')
  await nextTick()
  expect(checklist()).toEqual(['Age > 60'])
  expect(store.rank.name).toBe('stukov-citizen')
})

test('an outside-hierarchy Spitalian rank tracks its Background requirement', async () => {
  const store = useCharacterStore()
  store.setCult(config.cults.Spitalians)
  store.setEditorMode(EditorMode.Free)
  installTree(store)

  const badge = openRank('elder')
  expect(checklist()).toEqual(['Renown >= 4'])
  store.setOrigin(Origins.renown, 4)
  await nextTick()
  expect(checklist()).toEqual([])
  expect(badge.classList.contains('eligible')).toBe(true)
})

test('a read-only rank tree shows the tooltip but does not select a rank', () => {
  const store = useCharacterStore()
  store.setCult(config.cults.Spitalians)
  store.setEditorMode(EditorMode.Free)
  store.setOrigin(Origins.renown, 4)
  document.querySelector('.rank-tree-mount')?.setAttribute('data-readonly', 'true')
  installTree(store)

  const badge = openRank('elder')
  expect(document.querySelector('.rank-tip.show')).not.toBeNull()
  expect(badge.classList.contains('eligible')).toBe(true)
  const savedRank = store.rank
  badge.click()
  expect(store.rank).toBe(savedRank)
})
