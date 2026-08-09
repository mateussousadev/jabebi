<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()

async function onLogout() {
  await auth.logout()
  router.push('/')
}
</script>

<template>
  <header class="border-b border-neutral-200 bg-white">
    <nav class="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
      <RouterLink to="/" class="text-lg font-bold text-amber-700">JáBebi 🍺</RouterLink>

      <div class="flex items-center gap-4 text-sm">
        <RouterLink v-if="auth.isAdmin" to="/admin" class="text-neutral-600 hover:text-neutral-900">
          Admin
        </RouterLink>

        <template v-if="auth.isLoggedIn">
          <span class="hidden text-neutral-500 sm:inline">{{ auth.user.email }}</span>
          <button class="text-neutral-600 hover:text-neutral-900" @click="onLogout">Sair</button>
        </template>

        <RouterLink v-else to="/login" class="text-neutral-600 hover:text-neutral-900">
          Entrar
        </RouterLink>
      </div>
    </nav>
  </header>
</template>
