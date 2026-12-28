import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCampaignGm } from '@/auth/useCampaignGm'

vi.mock('@/auth/supabase', () => ({
  supabase: {
    auth: { onAuthStateChange: vi.fn() },
    from: vi.fn()
  }
}))

import { supabase } from '@/auth/supabase'

describe('GM sheet access', () => {
  const client = supabase!
  let authChanged: (event: string, session: { user: { id: string } } | null) => void
  const lookup = vi.fn()
  let wrapper: ReturnType<typeof mount> | undefined

  beforeEach(() => {
    vi.useFakeTimers()
    lookup.mockReset()
    vi.mocked(client.auth.onAuthStateChange).mockImplementation((handler) => {
      authChanged = handler as typeof authChanged
      return { data: { subscription: { id: 'test', callback: handler, unsubscribe: vi.fn() } } }
    })
    const request = { select: () => request, eq: () => request, maybeSingle: lookup }
    vi.mocked(client.from).mockReturnValue(request as unknown as ReturnType<typeof client.from>)
    wrapper = mount(defineComponent({ setup() {
      const gm = useCampaignGm()
      return () => h('span', gm.value ?? 'hidden')
    } }))
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  it('stays hidden for a player, a lookup error, or an unconfigured backend', async () => {
    expect(wrapper?.text()).toBe('hidden')
    for (const result of [{ data: null, error: null }, { data: null, error: 'unavailable' }]) {
      lookup.mockResolvedValueOnce(result)
      authChanged('SIGNED_IN', { user: { id: 'player' } })
      await vi.runAllTimersAsync()
      expect(wrapper?.text()).toBe('hidden')
    }
  })

  it('requires a matching GM account and hides on sign-out', async () => {
    lookup.mockResolvedValueOnce({ data: { user_id: 'gm' }, error: null })
    authChanged('SIGNED_IN', { user: { id: 'gm' } })
    await vi.runAllTimersAsync()
    expect(wrapper?.text()).toBe('gm')
    authChanged('SIGNED_OUT', null)
    await vi.runAllTimersAsync()
    expect(wrapper?.text()).toBe('hidden')
  })

  it('ignores an old GM lookup that completes after the account switches', async () => {
    let complete!: (value: unknown) => void
    lookup.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
    authChanged('SIGNED_IN', { user: { id: 'gm' } })
    await vi.runAllTimersAsync()
    lookup.mockResolvedValueOnce({ data: null, error: null })
    authChanged('SIGNED_IN', { user: { id: 'player' } })
    complete({ data: { user_id: 'gm' }, error: null })
    await vi.runAllTimersAsync()
    expect(wrapper?.text()).toBe('hidden')
  })
})
