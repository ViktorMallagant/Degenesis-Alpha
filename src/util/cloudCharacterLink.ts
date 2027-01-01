const characterParam = 'character'
const returnKey = 'cloud-character-after-discord'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function readCloudCharacterId(url = new URL(window.location.href)): string | null {
  const id = url.searchParams.get(characterParam)
  return id && uuidPattern.test(id) ? id.toLowerCase() : null
}

export function cloudCharacterLink(id: string, current = new URL(window.location.href)): string {
  const url = new URL(current.origin)
  url.pathname = current.pathname
  url.searchParams.set(characterParam, id)
  return url.href
}

export function clearCloudCharacterLink(): void {
  const url = new URL(window.location.href)
  if (!url.searchParams.has(characterParam)) return
  url.searchParams.delete(characterParam)
  window.history.replaceState(window.history.state, '', url.href)
}

export function rememberCloudCharacterReturn(): void {
  const id = readCloudCharacterId()
  try {
    if (id) window.sessionStorage.setItem(returnKey, id)
    else window.sessionStorage.removeItem(returnKey)
  } catch {
    // The visitor can reopen the link after signing in if tab storage is blocked.
  }
}

export function restoreCloudCharacterReturn(): void {
  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const callback = url.searchParams.has('code') || ['error', 'error_code', 'error_description']
    .some(key => url.searchParams.has(key) || fragment.has(key))
  if (!callback) return
  try {
    const id = window.sessionStorage.getItem(returnKey)
    window.sessionStorage.removeItem(returnKey)
    if (!id || !uuidPattern.test(id) || url.searchParams.has(characterParam)) return
    url.searchParams.set(characterParam, id)
    window.history.replaceState(window.history.state, '', url.href)
  } catch {
    // Tab storage is optional for Discord sign-in.
  }
}
