import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useCharacterStore } from '@/store'
import { CampaignConflict, getLinkedCampaignCharacter, listCampaignEntries, loadCampaignPortrait, normalizeCloudSheet, updateCampaignCardPortrait,
  updateCampaignCharacter, type CampaignEntry } from '@/store/campaignRoster'

vi.mock('@/auth/supabase', () => ({ supabase: { from: vi.fn() } }))
import { supabase } from '@/auth/supabase'

const sample = { storageVersion: 'v1', name: 'Ori', attributes: [], skills: [], origins: [] }

describe('campaign character data', () => {
  it.each(['owner', 'published', 'unavailable'] as const)('opens a cloud character link using roster permissions (%s)', async access => {
    const row = { id: 'character-id', owner_id: access === 'owner' ? 'owner' : null, sheet: sample, is_inactive: true }
    const from = vi.mocked(supabase!.from)
    from.mockClear()
    const request = {
      select: vi.fn(() => request), eq: vi.fn(() => request),
      maybeSingle: vi.fn(),
      overrideTypes: vi.fn().mockResolvedValueOnce({ data: access === 'owner' ? row : null, error: null })
        .mockResolvedValueOnce({ data: access === 'published' ? row : null, error: null })
    }
    request.maybeSingle.mockReturnValue(request)
    if (access === 'published') request.maybeSingle.mockReturnValueOnce(request).mockReturnValueOnce(request)
      .mockResolvedValueOnce({ data: { dossier: { biography: 'Public bio' } }, error: null })
    from.mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)
    const character = await getLinkedCampaignCharacter(row.id)
    if (access === 'unavailable') expect(character).toBeNull()
    else expect(character).toMatchObject({ owner_id: row.owner_id, is_inactive: true, sheet: { name: 'Ori' } })
    const sources = access === 'owner' ? ['campaign_characters'] : ['campaign_characters', 'campaign_player_npcs']
    if (access === 'published') {
      sources.push('campaign_player_dossiers')
      expect(character?.dossier?.biography).toBe('Public bio')
    }
    expect(from.mock.calls.flat()).toEqual(sources)
    expect(request.eq.mock.calls).toEqual(sources.map(() => ['id', row.id]))
  })

  it('round-trips a regular character without carrying private or deployment data', () => {
    setActivePinia(createPinia())
    const store = useCharacterStore()
    const image = 'data:image/jpeg;base64,AAAA'
    const sheet = normalizeCloudSheet({ ...sample, portrait: image, portraitFiche: image,
      portraitOriginal: image, biography: 'private', gmNotes: 'private', player_facing: true,
      other: { notes: ['Player sheet note'] }, statusPermanentSporeInfestations: [2] })
    store.loadCharacter(sheet)
    expect(store.asCharacter).toMatchObject({ name: 'Ori', portrait: image, portraitFiche: image,
      other: { notes: expect.arrayContaining(['Player sheet note']) }, statusPermanentSporeInfestations: [2] })
    expect(sheet).not.toHaveProperty('portraitOriginal')
    expect(sheet).not.toHaveProperty('biography')
    expect(sheet).not.toHaveProperty('gmNotes')
    expect(sheet).not.toHaveProperty('player_facing')
  })

  it('normalizes uploaded fields and does not load third-party or SVG portraits', () => {
    const sheet = normalizeCloudSheet({ ...sample, skills: [null, ['primal', 3], ['focus', '4']],
      inventory: [null, { itemId: 'gear', level: 2, free: true }],
      portrait: 'https://example.com/track', portraitFiche: 'data:image/svg+xml;base64,AAAA',
      legacyChoices: { gifted: { skills: [1, 'primal'] } }
    })
    expect(sheet.skills).toEqual([['primal', 3]])
    expect(sheet.inventory).toMatchObject([{ itemId: 'gear', level: 2, free: true }])
    expect(sheet.legacyChoices?.gifted.skills).toEqual(['primal'])
    expect(sheet.portrait).toBeUndefined()
    expect(sheet.portraitFiche).toBeUndefined()
  })

  it.each([
    { owner: 'player', npc: false, source: 'campaign_characters' },
    { owner: 'gm', npc: true, source: 'campaign_characters' },
    { owner: null, npc: false, source: 'campaign_player_npcs' },
    { owner: null, npc: true, source: 'campaign_player_npcs' }
  ])('prefers the card portrait from $source (owner $owner, NPC $npc)', async ({ owner, npc, source }) => {
    const portrait = 'data:image/png;base64,AAAA'
    const alternate = 'data:image/png;base64,BBBB'
    const row: CampaignEntry = { id: 'character-id', owner_id: owner, character_name: 'Ori', cult: null,
      is_npc: npc, player_facing: npc, review_status: 'approved', revision: 2, updated_at: 'now' }
    const from = vi.mocked(supabase!.from)
    from.mockClear()
    const request = { select: vi.fn(() => request), eq: vi.fn(() => request),
      maybeSingle: vi.fn().mockResolvedValue({ data: { portrait, alternate }, error: null }) }
    from.mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)

    await expect(loadCampaignPortrait(row)).resolves.toBe(portrait)
    expect(from.mock.calls).toEqual([[source]])
    expect(request.select).toHaveBeenCalledWith('portrait:sheet->>portrait,alternate:sheet->>portraitFiche')
    expect(request.eq).toHaveBeenCalledWith('id', row.id)

    request.maybeSingle.mockResolvedValue({ data: { portrait: null, alternate }, error: null })
    await expect(loadCampaignPortrait(row)).resolves.toBe(alternate)

    request.maybeSingle.mockResolvedValue({ data: null, error: null })
    await expect(loadCampaignPortrait(row)).resolves.toBeUndefined()
    expect(from.mock.calls).toEqual([[source], [source], [source]])
  })

  it('refuses to silently overwrite a newer cloud revision', async () => {
    const row: CampaignEntry = { id: 'character-id', owner_id: 'owner', character_name: 'Ori', cult: null,
      is_npc: false, player_facing: false, review_status: 'submitted', revision: 2, updated_at: 'now' }
    const request = { update: vi.fn(() => request), select: vi.fn(() => request),
      eq: vi.fn(() => request), maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }
    vi.mocked(supabase!.from).mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)
    await expect(updateCampaignCharacter(row, { review_status: 'approved' })).rejects.toBeInstanceOf(CampaignConflict)
    expect(request.eq.mock.calls).toEqual([['id', row.id], ['revision', row.revision]])
  })

  it('keeps the roster readable before the status upgrade is applied', async () => {
    const row: CampaignEntry = { id: 'character-id', owner_id: 'owner', character_name: 'Ori', cult: null,
      is_npc: false, player_facing: false, review_status: 'approved', revision: 2, updated_at: 'now' }
    const request = {
      select: vi.fn((_fields: string) => request),
      order: vi.fn(() => request),
      range: vi.fn(() => request),
      overrideTypes: vi.fn().mockResolvedValueOnce({
        data: null, error: { code: '42703', message: 'column campaign_characters.is_inactive does not exist' }
      }).mockResolvedValueOnce({ data: [row], error: null })
    }
    vi.mocked(supabase!.from).mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)
    await expect(listCampaignEntries(true)).resolves.toEqual([row])
    expect(request.select.mock.calls.map(([fields]) => fields.includes('is_inactive'))).toEqual([true, false])
  })

  it('saves one character status with its revision and retains the other status', async () => {
    const row: CampaignEntry = { id: 'character-id', owner_id: 'owner', character_name: 'Ori', cult: null,
      is_npc: false, player_facing: false, review_status: 'approved', revision: 2, updated_at: 'now' }
    const request = { update: vi.fn(() => request), select: vi.fn(() => request),
      eq: vi.fn(() => request), maybeSingle: vi.fn().mockResolvedValue({ data: { ...row, revision: 3 }, error: null }) }
    vi.mocked(supabase!.from).mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)
    await expect(updateCampaignCharacter({ ...row, is_inactive: true }, { is_deceased: true })).resolves.toMatchObject({
      revision: 3, is_inactive: true, is_deceased: true
    })
    expect(request.update).toHaveBeenCalledWith({ is_deceased: true })
    expect(request.eq.mock.calls).toEqual([['id', row.id], ['revision', row.revision]])
  })

  it.each([undefined, 'data:image/png;base64,BBBB'])('retains the sheet portrait when cropping a card (%s)', async alternate => {
    const original = 'data:image/png;base64,AAAA'
    const cropped = 'data:image/jpeg;base64,CCCC'
    const recropped = 'data:image/jpeg;base64,DDDD'
    const row: CampaignEntry = { id: 'character-id', owner_id: 'owner', character_name: 'Ori', cult: null,
      is_npc: true, player_facing: true, review_status: 'draft', revision: 2, updated_at: 'now' }
    const request = { update: vi.fn((_patch: { sheet: unknown }) => request), select: vi.fn(() => request),
      eq: vi.fn(() => request), maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }) }
    vi.mocked(supabase!.from).mockReturnValue(request as unknown as ReturnType<NonNullable<typeof supabase>['from']>)
    const initial = normalizeCloudSheet({ ...sample, portrait: original, portraitFiche: alternate })

    await updateCampaignCardPortrait({ ...row, sheet: initial }, cropped)
    const sheet = request.update.mock.lastCall![0].sheet
    expect(sheet).toMatchObject({ portrait: cropped, portraitOriginal: original, portraitFiche: alternate ?? original })
    expect(request.eq.mock.calls).toEqual([['id', row.id], ['revision', row.revision]])

    await updateCampaignCardPortrait({ ...row, revision: 3, sheet: normalizeCloudSheet(sheet, true) }, recropped)
    expect(request.update).toHaveBeenLastCalledWith({ sheet: expect.objectContaining({
      portrait: recropped, portraitOriginal: original, portraitFiche: alternate ?? original
    }) })
    expect(normalizeCloudSheet(sheet)).not.toHaveProperty('portraitOriginal')
  })
})
