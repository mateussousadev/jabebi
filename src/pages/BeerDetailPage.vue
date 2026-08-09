<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()

// TODO(catálogo): buscar a cerveja por route.params.id.
// TODO(avaliação): carregar MINHA review dessa cerveja (se existir) e permitir
// criar/editar — nota, sabor, amargor, notas livres.
</script>

<template>
  <section>
    <h1 class="text-2xl font-bold text-neutral-900">Cerveja</h1>
    <p class="mt-2 text-neutral-600">
      Detalhe da cerveja <code class="rounded bg-neutral-100 px-1">{{ route.params.id }}</code>.
    </p>
  </section>
</template>
