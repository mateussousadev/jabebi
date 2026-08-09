import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const loading = ref(false)
  /** true depois da primeira resolução de sessão — o guard espera por isso */
  const initialized = ref(false)
  const error = ref(null)

  const isLoggedIn = computed(() => user.value !== null)

  // TODO(auth): definir de onde vem a role de admin (ver DEPLOY_CHECKLIST.md).
  //
  // ⚠️  O braço `user_metadata.role` abaixo é APENAS placeholder de dev: o próprio
  // usuário consegue escrever nesse campo via supabase.auth.updateUser({ data }),
  // ou seja, qualquer conta se promove a admin sozinha. REMOVER ANTES DO DEPLOY.
  // `app_metadata` é seguro (só o servidor escreve). Alternativa preferida:
  // tabela `profiles` com coluna `role` + RLS.
  const isAdmin = computed(
    () =>
      user.value?.app_metadata?.role === 'admin' ||
      user.value?.user_metadata?.role === 'admin',
  )

  /** Lê a sessão persistida e assina mudanças de auth. Idempotente. */
  async function fetchSession() {
    if (!isSupabaseConfigured) {
      initialized.value = true
      return null
    }

    loading.value = true
    try {
      const { data, error: err } = await supabase.auth.getSession()
      if (err) throw err
      user.value = data.session?.user ?? null

      if (!unsubscribe) {
        const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
          user.value = session?.user ?? null
        })
        unsubscribe = () => sub.subscription.unsubscribe()
      }

      return data.session
    } catch (err) {
      error.value = err.message
      user.value = null
      return null
    } finally {
      loading.value = false
      initialized.value = true
    }
  }

  let unsubscribe = null

  async function login(email, password) {
    if (!isSupabaseConfigured) {
      error.value = 'Supabase não configurado.'
      return { error: error.value }
    }

    loading.value = true
    error.value = null
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (err) throw err
      user.value = data.user
      return { data }
    } catch (err) {
      error.value = err.message
      return { error: err.message }
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    if (!isSupabaseConfigured) {
      user.value = null
      return
    }

    loading.value = true
    try {
      await supabase.auth.signOut()
      user.value = null
    } finally {
      loading.value = false
    }
  }

  return {
    user,
    loading,
    initialized,
    error,
    isLoggedIn,
    isAdmin,
    fetchSession,
    login,
    logout,
  }
})
