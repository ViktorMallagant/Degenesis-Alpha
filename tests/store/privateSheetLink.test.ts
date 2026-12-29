import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCloudCopyId, getPrivateSheetId, loadLocalDossier, movePrivateSheetLink, removePrivateSheetLink, storeLocalDossier } from '@/store/privateSheetLink'

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('private character sheet links', () => {
  it('keeps local Dossier drafts linked through a rename without exposing them to another account', () => {
    const dossier = { physicalDescription: 'Gray coat', personality: 'Quiet', biography: 'Grew up in Justitian' }
    storeLocalDossier('Ori', 'player', dossier)
    expect(loadLocalDossier('Ori', 'other-player')).toBeNull()
    movePrivateSheetLink('Ori', 'Ori II')
    expect(loadLocalDossier('Ori II', 'player')).toEqual(dossier)
    removePrivateSheetLink('Ori II')
    expect(loadLocalDossier('Ori II', 'player')).toBeNull()
  })
  it('reuses the GM private sheet identity but keeps other browser accounts separate', () => {
    const gm = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'
    const player = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'
    const other = 'cccccccc-cccc-4ccc-cccc-cccccccccccc'
    vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(gm).mockReturnValueOnce(player).mockReturnValueOnce(other)
    expect(getPrivateSheetId('Ori')).toBe(gm)
    expect(getCloudCopyId('Ori', 'gm', true)).toBe(gm)
    expect(getCloudCopyId('Ori', 'player', false)).toBe(player)
    expect(getCloudCopyId('Ori', 'other-player', false)).toBe(other)
    movePrivateSheetLink('Ori', 'Ori II')
    expect(getCloudCopyId('Ori II', 'gm', true)).toBe(gm)
    expect(getCloudCopyId('Ori II', 'player', false)).toBe(player)
  })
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
