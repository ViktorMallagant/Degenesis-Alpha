<template>
  <template v-if="supabase">
    <v-list-item v-if="signedIn" :title="displayName || t('messages.discordAccount.signedIn')" :prepend-icon="mdiAccountCircleOutline">
      <template #subtitle>
        <button type="button" class="text-decoration-underline" :disabled="busy" @click="signOut">
          {{ t('messages.discordAccount.signOut') }}
        </button>
      </template>
    </v-list-item>
    <v-list-item
      v-else
      tag="button"
      type="button"
      class="w-100 text-left"
      :prepend-icon="mdiLogin"
      :title="t('messages.discordAccount.signIn')"
      :disabled="busy"
      @click="signIn"
    />
    <p v-if="error" class="text-caption text-error px-4 pb-2" role="alert">
      {{ t(`messages.discordAccount.${error}`) }}
    </p>
    <v-divider class="my-2" />
  </template>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { mdiAccountCircleOutline, mdiLogin } from '@mdi/js'
import { clearFailedAuthCallback, getDiscordReturnUrl, supabase } from '@/auth/supabase'
import { rememberCloudCharacterReturn } from '@/util/cloudCharacterLink'

const { t } = useI18n()
const signedIn = ref(false)
const displayName = ref('')
const busy = ref(true)
const error = ref<'' | 'signInError' | 'signOutError'>('')
let unsubscribe: (() => void) | undefined

onMounted(async () => {
  if (!supabase) return
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    signedIn.value = Boolean(session)
    const metadata = session?.user.user_metadata
    const name = metadata?.full_name ?? metadata?.preferred_username ?? metadata?.name
    displayName.value = typeof name === 'string' ? name : ''
  })
  unsubscribe = () => subscription.unsubscribe()

  try {
    const { error: authError } = await supabase.auth.initialize()
    if (authError) throw authError
  } catch {
    clearFailedAuthCallback()
    error.value = 'signInError'
  } finally {
    busy.value = false
  }
})

onUnmounted(() => unsubscribe?.())

async function signIn() {
  if (!supabase || busy.value) return
  error.value = ''
  busy.value = true
  try {
    rememberCloudCharacterReturn()
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: getDiscordReturnUrl(window.location.origin, import.meta.env.BASE_URL) }
    })
    if (authError) throw authError
  } catch {
    error.value = 'signInError'
    busy.value = false
  }
}

defineExpose({ signIn, busy })

async function signOut() {
  if (!supabase || busy.value) return
  error.value = ''
  busy.value = true
  try {
    const { error: authError } = await supabase.auth.signOut({ scope: 'local' })
    if (authError) throw authError
  } catch {
    error.value = 'signOutError'
  } finally {
    busy.value = false
  }
}
</script>
