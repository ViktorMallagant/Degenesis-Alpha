// Only the random link is stored locally. Private sheet content is never stored here
// or included in a character's shareable data.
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
  localStorage.removeItem(key(name))
}

export function getCloudCopyId(name: string, accountId: string, gm: boolean): string {
  const source = getPrivateSheetId(name)
  if (gm) return source
  const copyKey = `campaign-copy:${accountId}:${source}`
  const id = localStorage.getItem(copyKey) ?? crypto.randomUUID()
  localStorage.setItem(copyKey, id)
  return id
}
