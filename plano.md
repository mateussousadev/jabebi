Vou construir um app chamado "JáBebi" — catalogador pessoal de cervejas brasileiras.

## Stack
- Vue 3 + Vite + Composition API (<script setup>)
- Vue Router 4
- Pinia (state management)
- Supabase JS (auth  + banco)
- Tailwind CSS v3
- Deploy: Cloudflare Pages

## O que quero nessa primeira sessão
1. Scaffold do projeto com `npm create vite@latest jabebi -- --template vue`
2. Instalar dependências: vue-router, pinia, @supabase/supabase-js, tailwindcss
3. Configurar Tailwind
4. Criar `.env.example` com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
5. Criar `src/lib/supabase.js` — client do Supabase lendo as env vars
6. Estrutura de pastas:
   src/
     components/
     pages/
     stores/
     router/
     lib/

7. Vue Router com rotas iniciais:
   - / → HomePage (catálogo)
   - /login → LoginPage
   - /cerveja/:id → BeerDetailPage
   - /admin → AdminPage (guard: só admin)
   - navigation guard verificando sessão Supabase

8. Pinia store: useAuthStore com state user, actions login/logout/fetchSession

9. App.vue com navbar básica (logo + link login/logout)

## Contexto Supabase (não crie ainda, só deixe os TODOs)
- Tabela `beers`: id, name, brewery, style, abv, logo_url, description
- Tabela `reviews`: id, user_id, beer_id, rating, flavor, bitterness, notes, status
- RLS será configurado depois manualmente

## Não fazer agora
- UI final
- Seed de dados
- Lógica de avaliação
- Deploy

Crie o projeto, instale tudo, configure e deixe rodando com `npm run dev` sem erros.

## Ao finalizar
Quando tudo estiver funcionando, crie um arquivo `NEXT_STEPS.md` na raiz do projeto com:
- Resumo do que foi feito nessa sessão
- Plano detalhado para a próxima sessão (Supabase: criação das tabelas, RLS policies, seed de cervejas brasileiras)
- Plano detalhado para a sessão seguinte (autenticação: fluxo de login/cadastro, proteção de rotas, persistência de sessão)
- Lista de decisões técnicas que ainda precisam ser tomadas
- Qualquer TODO ou débito técnico deixado no código
