import { supabase } from '@/auth/supabase'
import { normalizeOtherDetails } from '@/config/otherDetails'
import type { Character } from './character'

export type ReviewStatus = 'draft' | 'submitted' | 'approved' | 'changes_requested'
export const campaignStatusLabels: Record<ReviewStatus, string> = {
  draft: 'Private draft', submitted: 'Submitted for review', approved: 'Approved', changes_requested: 'Changes requested'
}
export type CampaignEntry = {
  id: string
  owner_id: string | null
  character_name: string
  cult: string | null
  is_npc: boolean
  player_facing: boolean
  pc_player_facing?: boolean
  show_inventory?: boolean
  show_cult_relationships?: boolean
  show_other?: boolean
  is_inactive?: boolean
  is_deceased?: boolean
  review_status: ReviewStatus
  revision: number
  updated_at: string
}

const columns = 'id,owner_id,character_name,cult,is_npc,player_facing,review_status,revision,updated_at,show_inventory,show_cult_relationships,show_other,pc_player_facing'
const statusColumns = `${columns},is_inactive,is_deceased` as const
export const campaignLifecycle = [
  { key: 'is_inactive', label: 'Inactive' },
  { key: 'is_deceased', label: 'Deceased' }
] as const
export type CampaignLifecycleFlag = typeof campaignLifecycle[number]['key']
export const dossierFields = ['physicalDescription', 'personality', 'biography'] as const
export type Dossier = Record<typeof dossierFields[number], string>
export const normalizeDossier = (value: unknown): Dossier => Object.fromEntries(
  dossierFields.map(field => [field, text(record(value)[field])])
) as Dossier
export type CampaignCharacter = CampaignEntry & { sheet: Character; dossier?: Dossier; rosterDossierSaved?: boolean }
type CampaignSheetRow = CampaignEntry & { sheet: unknown }
export const optionalNpcTabs = [
  { key: 'show_inventory', label: 'Inventory' },
  { key: 'show_cult_relationships', label: 'Cult Relationships' },
  { key: 'show_other', label: 'Other' }
] as const
export type NpcTab = typeof optionalNpcTabs[number]['key']
export type NpcLink = { npc_id: string; pc_id: string }

function client() {
  if (!supabase) throw new Error('Cloud storage is not configured')
  return supabase
}

export function isRosterSetupError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(code ?? '')
}

export function isRosterStatusSetupError(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  return (code === '42703' || code === 'PGRST204') && /\bis_(inactive|deceased)\b/.test(message ?? '')
}

async function readWithStatus<T extends { error: unknown }>(
  read: (fields: typeof columns | typeof statusColumns) => PromiseLike<T>
): Promise<T> {
  const result = await read(statusColumns)
  return isRosterStatusSetupError(result.error) ? read(columns) : result
}

async function listEntries(table: 'campaign_characters' | 'campaign_player_npcs'): Promise<CampaignEntry[]> {
  const entries: CampaignEntry[] = []
  const pageSize = 100
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await readWithStatus(fields => client().from(table).select(fields)
      .order('id').range(start, start + pageSize - 1).overrideTypes<CampaignEntry[], { merge: false }>())
    if (error) throw error
    entries.push(...data)
    if (data.length < pageSize) return entries
  }
}

export async function loadCampaignPortrait(entry: CampaignEntry): Promise<string | undefined> {
  // Published PCs and NPCs both have redacted ownership and use the same view as their sheets.
  const published = entry.owner_id === null
  const { data, error } = await client().from(published ? 'campaign_player_npcs' : 'campaign_characters')
    .select('portrait:sheet->>portrait,alternate:sheet->>portraitFiche').eq('id', entry.id).maybeSingle()
  if (error) throw error
  return safePortrait(data?.portrait) ?? safePortrait(data?.alternate)
}

export async function listCampaignEntries(gm: boolean): Promise<CampaignEntry[]> {
  const own = listEntries('campaign_characters')
  if (gm) return own
  const [pcs, npcs] = await Promise.all([own, listEntries('campaign_player_npcs')])
  const entries = new Map(pcs.map(row => [row.id, row]))
  npcs.forEach(row => entries.set(row.id, row))
  return [...entries.values()]
}

export async function getCampaignCharacter(id: string, published = false): Promise<CampaignCharacter | null> {
  if (!published) {
    const { data, error } = await readWithStatus(fields => client().from('campaign_characters')
      .select(`${fields},sheet,roster_dossier`).eq('id', id).maybeSingle()
      .overrideTypes<CampaignSheetRow & { roster_dossier: Record<string, unknown> }, { merge: false }>())
    if (error) throw error
    if (!data) return null
    return { ...data, sheet: normalizeCloudSheet(data.sheet, true), dossier: normalizeDossier(data.roster_dossier),
      rosterDossierSaved: dossierFields.some(field => typeof data.roster_dossier?.[field] === 'string') }
  }
  const { data, error } = await readWithStatus(fields => client().from('campaign_player_npcs')
    .select(`${fields},sheet`).eq('id', id).maybeSingle().overrideTypes<CampaignSheetRow, { merge: false }>())
  if (error) throw error
  if (!data) return null
  const dossier = await client().from('campaign_player_dossiers').select('dossier').eq('id', id).maybeSingle()
  if (dossier.error) throw dossier.error
  if (!dossier.data) return null
  return { ...data, sheet: normalizeCloudSheet(data.sheet), dossier: normalizeDossier(dossier.data.dossier) }
}

export async function getLinkedCampaignCharacter(id: string): Promise<CampaignCharacter | null> {
  return (await getCampaignCharacter(id)) ?? getCampaignCharacter(id, true)
}

export async function loadGmDossier(characterId: string, ownerId: string): Promise<Dossier | null> {
  const { data, error } = await client().from('character_gm_sheets').select('content')
    .eq('owner_id', ownerId).eq('character_id', characterId).eq('sheet_type', 'dossier').maybeSingle()
  if (error) throw error
  return data ? normalizeDossier(data.content) : null
}

export async function createCampaignCharacter(id: string, ownerId: string, sheet: Character, npc: boolean, submit = false, dossier?: Dossier): Promise<CampaignEntry> {
  const { data, error } = await client().from('campaign_characters')
    .insert({ id, owner_id: ownerId, sheet: prepareCloudSheet(sheet), is_npc: npc,
      review_status: submit ? 'submitted' : 'draft', ...(dossier ? { roster_dossier: normalizeDossier(dossier) } : {}) })
    .select(columns).single()
  if (error) throw error
  return data
}

export class CampaignConflict extends Error {}
export class CampaignSheetTooLarge extends Error {}

export async function updateCampaignCharacter(
  entry: CampaignEntry,
  patch: { sheet?: Character; review_status?: ReviewStatus; player_facing?: boolean; is_npc?: true;
    pc_player_facing?: boolean; roster_dossier?: Dossier } & Partial<Record<NpcTab | CampaignLifecycleFlag, boolean>>
): Promise<CampaignEntry> {
  const { data, error } = await client().from('campaign_characters')
    .update(patch.sheet ? { ...patch, sheet: prepareCloudSheet(patch.sheet, true) } : patch)
    .eq('id', entry.id).eq('revision', entry.revision).select(columns).maybeSingle()
  if (error) throw error
  if (!data) throw new CampaignConflict('The cloud record changed or is no longer available')
  return { ...data, is_inactive: patch.is_inactive ?? entry.is_inactive, is_deceased: patch.is_deceased ?? entry.is_deceased }
}

export function updateCampaignCardPortrait(entry: CampaignCharacter, image: string): Promise<CampaignEntry> {
  const { sheet } = entry
  const portrait = safePortrait(image)
  const portraitOriginal = sheet.portraitOriginal ?? sheet.portrait ?? sheet.portraitFiche
  if (!entry.owner_id || !portrait || !portraitOriginal) throw new Error('Card portrait is unavailable')
  return updateCampaignCharacter(entry, {
    sheet: { ...sheet, portrait, portraitOriginal, portraitFiche: sheet.portraitFiche ?? portraitOriginal }
  })
}

export async function deleteCampaignCharacter(entry: CampaignEntry): Promise<void> {
  const { data, error } = await client().from('campaign_characters').delete()
    .eq('id', entry.id).eq('revision', entry.revision).select('id').maybeSingle()
  if (error) throw error
  if (!data) throw new CampaignConflict('The cloud record changed or is no longer available')
}

export async function listNpcLinks(): Promise<NpcLink[]> {
  const { data, error } = await client().from('campaign_npc_links').select('npc_id,pc_id')
  if (error) throw error
  return data
}

export async function setNpcLink(npcId: string, pcId: string | null): Promise<void> {
  const db = client().from('campaign_npc_links')
  const { error } = pcId ? await db.upsert({ npc_id: npcId, pc_id: pcId }) : await db.delete().eq('npc_id', npcId)
  if (error) throw error
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const strings = (value: unknown) => Array.isArray(value) ? value.filter(v => typeof v === 'string') : []
const numbers = (value: unknown) => Array.isArray(value) ? value.filter(Number.isFinite) : []
const fields = <T extends string>(value: unknown, allowed: readonly T[]) =>
  allowed.includes(value as T) ? value as T : undefined
const text = (value: unknown) => typeof value === 'string' ? value : ''
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : undefined
const safePortrait = (value: unknown) => /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(text(value))
  ? text(value) : undefined

function scores(value: unknown): [string, number][] {
  return Array.isArray(value) ? value.filter((pair): pair is [string, number] =>
    Array.isArray(pair) && typeof pair[0] === 'string' && Number.isFinite(pair[1])) : []
}

// Cloud payloads are untrusted. Copy only the supported character fields, never arbitrary
// properties, private tab text, or image URLs pointing to third-party sites.
export function normalizeCloudSheet(value: unknown, includeOriginal = false): Character {
  const v = record(value)
  if (v.storageVersion !== 'v1' || !text(v.name).trim()) throw new Error('Invalid character sheet')
  const other = record(v.other)
  const scars = record(other.scars)
  const status = record(v.statusSoftSelections)
  return {
    storageVersion: 'v1', name: text(v.name), culture: text(v.culture), concept: text(v.concept),
    cult: text(v.cult), rank: text(v.rank), clan: text(v.clan),
    attributes: scores(v.attributes), skills: scores(v.skills), origins: scores(v.origins),
    potentials: scores(v.potentials), legacies: scores(v.legacies),
    age: text(v.age), gender: text(v.gender), height: text(v.height), weight: text(v.weight), experience: text(v.experience),
    editorMode: fields(v.editorMode, ['hardLimits', 'softLimits', 'free']) as Character['editorMode'],
    portrait: safePortrait(v.portrait), portraitFiche: safePortrait(v.portraitFiche),
    ...(includeOriginal ? { portraitOriginal: safePortrait(v.portraitOriginal) } : {}),
    inventory: Array.isArray(v.inventory) ? v.inventory.map(record).filter(item => typeof item.itemId === 'string')
      .map(item => ({ itemId: text(item.itemId), purchasedWithResources: item.purchasedWithResources === true,
        decrementedResources: item.decrementedResources === true, level: finite(item.level),
        entrepreneurResources: item.entrepreneurResources === true || undefined,
        fromLegacy: text(item.fromLegacy) || undefined, free: item.free === true || undefined })) : [],
    resourceMode: fields(v.resourceMode, ['A', 'B', 'C']) as Character['resourceMode'],
    manualLC: finite(v.manualLC) ?? null,
    legacyChoices: Object.fromEntries(Object.entries(record(v.legacyChoices)).map(([key, choice]) => [key, {
      attributes: strings(record(choice).attributes), skills: strings(record(choice).skills)
    }])),
    giftedBonuses: Object.fromEntries(Object.entries(record(v.giftedBonuses)).filter(([, n]) => Number.isFinite(n))) as Record<string, number>,
    sidewinderOldCultName: text(v.sidewinderOldCultName) || null,
    mentalPowerChoice: fields(v.mentalPowerChoice, ['primal', 'focus'] as const) ?? null,
    mentalResistanceChoice: fields(v.mentalResistanceChoice, ['faith', 'willpower'] as const) ?? null,
    imposteurCultName: text(v.imposteurCultName) || null,
    renegadeCultNames: strings(v.renegadeCultNames),
    cultRelationships: Object.fromEntries(Object.entries(record(v.cultRelationships)).filter(([, n]) => Number.isFinite(n))),
    other: normalizeOtherDetails({
      scars: { groupName: text(scars.groupName), alignment: text(scars.alignment), constellation: text(scars.constellation),
        scarsValue: text(scars.scarsValue), infamy: finite(scars.infamy) ?? 0 },
      complications: text(other.complications), notes: strings(other.notes),
      artifacts: Array.isArray(other.artifacts) ? other.artifacts.map(record).map(a => ({
        name: text(a.name), activation: text(a.activation), operation: text(a.operation), appraisalValue: text(a.appraisalValue)
      })) : []
    }),
    statusSoftSelections: { ego: numbers(status.ego), sporeInfestations: numbers(status.sporeInfestations),
      fleshwounds: numbers(status.fleshwounds), trauma: numbers(status.trauma) },
    statusPermanentSporeInfestations: numbers(v.statusPermanentSporeInfestations)
  }
}

function prepareCloudSheet(value: Character, includeOriginal = false): Character {
  const sheet = normalizeCloudSheet(value, includeOriginal)
  if (new TextEncoder().encode(JSON.stringify(sheet)).length > 2_000_000) throw new CampaignSheetTooLarge()
  return sheet
}
