import { onMounted, onUnmounted, ref, readonly, type Ref } from 'vue'
import { supabase } from './supabase'

export function useCampaignGm(accountId?: Ref<string | null>, accountReady?: Ref<boolean>) {
  const gmUserId = ref<string | null>(null)
  let subscription: { unsubscribe: () => void } | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let generation = 0

  onMounted(() => {
    const client = supabase
    if (!client) {
      if (accountReady) accountReady.value = true
      return
    }

    subscription = client.auth.onAuthStateChange((_event, session) => {
      const account = session?.user.id ?? null
      if (accountReady) accountReady.value = false
      if (accountId) accountId.value = account
      const current = ++generation
      clearTimeout(timer)
      if (account !== gmUserId.value) gmUserId.value = null
      if (!account) {
        if (accountReady) accountReady.value = true
        return
      }

      // Run the database call after the Supabase auth callback has released its lock.
      timer = setTimeout(async () => {
        let allowed = false
        try {
          const { data, error } = await client.from('campaign_gms').select('user_id')
            .eq('user_id', account).maybeSingle()
          allowed = !error && data?.user_id === account
        } catch {
          // Unconfigured or unavailable backend: do not grant access.
        }
        if (current === generation) {
          gmUserId.value = allowed ? account : null
          if (accountReady) accountReady.value = true
        }
      }, 0)
    }).data.subscription
  })

  onUnmounted(() => {
    ++generation
    clearTimeout(timer)
    subscription?.unsubscribe()
  })

  return readonly(gmUserId)
}
