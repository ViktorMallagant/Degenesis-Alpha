import { createClient } from '@supabase/supabase-js'
import { restoreCloudCharacterReturn } from '@/util/cloudCharacterLink'

const projectUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Restore the pinned destination before the auth client consumes the callback URL.
if (projectUrl && publishableKey?.startsWith('sb_publishable_')) restoreCloudCharacterReturn()

// Auth is optional for local development and does not own character storage.
export const supabase = projectUrl && publishableKey?.startsWith('sb_publishable_')
  ? createClient(projectUrl, publishableKey, { auth: { flowType: 'pkce' } })
  : null

export function getDiscordReturnUrl(origin: string, base: string): string {
  return new URL(base, origin).href
}

export function clearFailedAuthCallback(): void {
  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const oauthErrors = ['error', 'error_code', 'error_description']
  const hasFragmentError = fragment.has('error') &&
    (fragment.has('error_description') || fragment.has('error_code'))
  const hasQueryError = url.searchParams.has('error') &&
    (url.searchParams.has('error_description') || url.searchParams.has('error_code'))

  if (!url.searchParams.has('code') && !hasFragmentError && !hasQueryError) return
  url.searchParams.delete('code')
  if (hasQueryError) oauthErrors.forEach(key => url.searchParams.delete(key))
  if (hasFragmentError) {
    oauthErrors.forEach(key => fragment.delete(key))
    url.hash = fragment.toString()
  }
  window.history.replaceState(window.history.state, '', url.href)
}
