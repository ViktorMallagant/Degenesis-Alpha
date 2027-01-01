import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import DiscordAccount from '../../src/components/DiscordAccount.vue'
import { cloudCharacterLink, readCloudCharacterId, restoreCloudCharacterReturn } from '@/util/cloudCharacterLink'

const auth = vi.hoisted(() => ({
  initialize: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  unsubscribe: vi.fn()
}))

vi.mock('@/auth/supabase', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/auth/supabase')>(),
  supabase: { auth }
}))

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const mountAccount = () => mount(DiscordAccount, {
  global: {
    stubs: {
      VListItem: defineComponent({
        props: ['tag', 'title'],
        setup: (props, { slots }) => () => h(props.tag || 'div', [props.title, slots.subtitle?.()])
      }),
      VDivider: true
    }
  }
})

describe('Discord account controls', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    auth.initialize.mockResolvedValue({ error: null })
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: auth.unsubscribe } } })
    auth.signInWithOAuth.mockResolvedValue({ error: null })
    auth.signOut.mockResolvedValue({ error: null })
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
    window.sessionStorage.clear()
  })

  test('starts Discord auth and returns to the GitHub Pages app base', async () => {
    const wrapper = mountAccount()
    await flushPromises()
    await wrapper.get('button').trigger('click')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'discord',
      options: { redirectTo: `${window.location.origin}/Degenesis-Alpha/` }
    })
    wrapper.unmount()
    expect(auth.unsubscribe).toHaveBeenCalledOnce()
  })

  test('returns to a pinned cloud character after Discord sign-in using the existing callback', async () => {
    const id = 'd8c832af-74a0-4a1d-a28f-969ca4fc2a02'
    window.history.replaceState(null, '', `/Degenesis-Alpha/?character=${id}`)
    const wrapper = mountAccount()
    await flushPromises()
    await wrapper.get('button').trigger('click')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'discord',
      options: { redirectTo: `${window.location.origin}/Degenesis-Alpha/` }
    })
    window.history.replaceState(null, '', '/Degenesis-Alpha/?code=discord-code')
    restoreCloudCharacterReturn()
    expect(readCloudCharacterId()).toBe(id)
    expect(new URL(window.location.href).searchParams.get('code')).toBe('discord-code')
    expect(cloudCharacterLink(id)).toBe(`${window.location.origin}/Degenesis-Alpha/?character=${id}`)

    window.history.replaceState(null, '', '/Degenesis-Alpha/?code=another-code')
    restoreCloudCharacterReturn()
    expect(readCloudCharacterId()).toBeNull()
    wrapper.unmount()
  })

  test('rejects invalid cloud IDs and omits local share data from copied links', () => {
    const id = 'd8c832af-74a0-4a1d-a28f-969ca4fc2a02'
    const url = new URL('https://example.test/Degenesis-Alpha/?character=invalid#view=local-sheet')
    expect(readCloudCharacterId(url)).toBeNull()
    expect(cloudCharacterLink(id, url)).toBe(`https://example.test/Degenesis-Alpha/?character=${id}`)
  })

  test('shows the account from the session and signs out only this session', async () => {
    const wrapper = mountAccount()
    const stateChange = auth.onAuthStateChange.mock.calls[0][0]
    stateChange('SIGNED_IN', { user: { user_metadata: { full_name: 'Test Chronicler' } } })
    await flushPromises()
    expect(wrapper.text()).toContain('Test Chronicler')
    await wrapper.get('button').trigger('click')
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    stateChange('SIGNED_OUT', null)
    await flushPromises()
    expect(wrapper.text()).toContain('messages.discordAccount.signIn')
    wrapper.unmount()
  })

  test('cleans up a failed callback without removing a character share fragment', async () => {
    window.history.replaceState(null, '', '/Degenesis-Alpha/?code=expired#bb=share-key')
    auth.initialize.mockResolvedValue({ error: new Error('Expired code') })
    const wrapper = mountAccount()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('messages.discordAccount.signInError')
    expect(window.location.search).toBe('')
    expect(window.location.hash).toBe('#bb=share-key')
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })
})
