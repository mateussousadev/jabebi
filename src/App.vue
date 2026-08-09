<script setup>
import TheNavbar from './components/TheNavbar.vue'
</script>

<template>
  <div class="min-h-screen bg-neutral-50 text-neutral-900">
    <TheNavbar />
    <main class="mx-auto max-w-4xl px-4 py-8">
      <RouterView />
    </main>
  </div>
</template>
