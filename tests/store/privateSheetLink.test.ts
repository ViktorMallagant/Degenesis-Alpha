import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPrivateSheetId, movePrivateSheetLink, removePrivateSheetLink } from '@/store/privateSheetLink'

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('private character sheet links', () => {
  it('keeps different characters separate, even if one has a special name', () => {
    const a = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'
    const b = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'
    vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(a).mockReturnValueOnce(b)
    expect(getPrivateSheetId('character-Ori')).toBe(a)
    expect(getPrivateSheetId('Ori')).toBe(b)
    expect(getPrivateSheetId('character-Ori')).toBe(a)
    expect(Object.keys(localStorage).some(key => key.startsWith('character-'))).toBe(false)
  })

  it('keeps the same link on rename and does not reuse it after deletion', () => {
    const a = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'
    const b = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'
    vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(a).mockReturnValueOnce(b)
    expect(getPrivateSheetId('Ori')).toBe(a)
    movePrivateSheetLink('Ori', 'Ori')
    movePrivateSheetLink('Ori', 'Ori II')
    expect(getPrivateSheetId('Ori II')).toBe(a)
    removePrivateSheetLink('Ori II')
    expect(getPrivateSheetId('Ori II')).toBe(b)
    expect(localStorage.getItem('gm-sheet-link:Ori')).toBeNull()
  })
})
