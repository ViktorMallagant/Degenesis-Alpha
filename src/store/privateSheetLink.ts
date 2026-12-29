// Local character links and player Dossier drafts are outside the exported sheet.
// GM Notes never enter this storage.
import { normalizeDossier, type Dossier } from './campaignRoster'

const key = (name: string) => `gm-sheet-link:${name}`

export function getPrivateSheetId(name: string): string {
  const existing = localStorage.getItem(key(name))
  if (existing) return existing

  const id = crypto.randomUUID()
  localStorage.setItem(key(name), id)
  return id
}

export function movePrivateSheetLink(oldName: string, newName: string): void {
  if (oldName === newName) return
  const id = localStorage.getItem(key(oldName))
  if (id) {
    localStorage.setItem(key(newName), id)
    localStorage.removeItem(key(oldName))
  }
}

export function removePrivateSheetLink(name: string): void {
  const id = localStorage.getItem(key(name))
  if (id) {
    for (const storedKey of Object.keys(localStorage)) {
      if (storedKey.startsWith('local-dossier:') && storedKey.endsWith(`:${id}`)) localStorage.removeItem(storedKey)
    }
  }
  localStorage.removeItem(key(name))
}

const dossierKey = (name: string, ownerId: string) => `local-dossier:${ownerId}:${getPrivateSheetId(name)}`

export function loadLocalDossier(name: string, ownerId: string): Dossier | null {
  const saved = localStorage.getItem(dossierKey(name, ownerId))
  return saved ? normalizeDossier(JSON.parse(saved)) : null
}

export function storeLocalDossier(name: string, ownerId: string, dossier: Dossier): void {
  localStorage.setItem(dossierKey(name, ownerId), JSON.stringify(normalizeDossier(dossier)))
}

export function getCloudCopyId(name: string, accountId: string, gm: boolean): string {
  const source = getPrivateSheetId(name)
  if (gm) return source
  const copyKey = `campaign-copy:${accountId}:${source}`
  const id = localStorage.getItem(copyKey) ?? crypto.randomUUID()
  localStorage.setItem(copyKey, id)
  return id
}
