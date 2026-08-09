# JáBebi — Próximos Passos

## Sessão 1 — o que foi feito

Scaffold completo e funcional. `npm run dev` sobe em http://localhost:5173 sem erros,
e `npm run build` passa.

**Stack instalada**

| Pacote | Versão |
| --- | --- |
| vue | 3.5.x |
| vite | 8.2.x |
| vue-router | 4.6.x |
| pinia | 4.0.x |
| @supabase/supabase-js | 2.112.x |
| tailwindcss | 3.4.x (+ postcss, autoprefixer) |

**Estrutura criada**

```
src/
  components/TheNavbar.vue      navbar (logo + admin + login/logout)
  pages/HomePage.vue            catálogo (placeholder)
  pages/LoginPage.vue           form de e-mail/senha ligado ao store
  pages/BeerDetailPage.vue      detalhe por :id (placeholder)
  pages/AdminPage.vue           área restrita (placeholder)
  pages/NotFoundPage.vue        404 catch-all
  stores/auth.js                useAuthStore
  router/index.js               rotas + navigation guard
  lib/supabase.js               client + TODOs de schema
  style.css                     diretivas do Tailwind
  App.vue                       layout + <RouterView>
  main.js                       createApp + pinia + router
```

**Rotas**

| Path | Nome | Meta |
| --- | --- | --- |
| `/` | home | — |
| `/login` | login | `guestOnly` |
| `/cerveja/:id` | beer-detail | — |
| `/admin` | admin | `requiresAuth`, `requiresAdmin` |
| `/:pathMatch(.*)*` | not-found | — |

O guard em [src/router/index.js](src/router/index.js) resolve a sessão do Supabase
antes de decidir (`await auth.fetchSession()` na primeira navegação), redireciona
para `/login?redirect=…` quando falta auth, e joga pra `/` quando falta role de admin.

**Store** — `useAuthStore` (setup store): state `user`, `loading`, `initialized`, `error`;
getters `isLoggedIn`, `isAdmin`; actions `login(email, password)`, `logout()`, `fetchSession()`.
`fetchSession` também assina `onAuthStateChange`, então login/logout em outra aba
reflete no app.

**Decisões que tomei no caminho** (revisar se discordar)

1. **Scaffold na raiz**, não em `jabebi/jabebi`. O diretório de trabalho já era
   `jabebi`, então evitei o aninhamento.
2. **`lib/supabase.js` não quebra sem env vars.** Exporta `isSupabaseConfigured` e
   `supabase = null` quando faltam as credenciais, com um `console.warn`. Sem isso,
   `createClient('')` lança e o app não sobe — e o plano pedia dev rodando sem erros.
   As actions do store checam a flag antes de chamar a rede.
3. **`public/_redirects`** com `/* /index.html 200`. Uma linha, mas sem ela o
   `createWebHistory` dá 404 em deep-link no Cloudflare Pages. Deploy em si não foi tocado.
4. **`.gitignore`** ganhou `.env`, `.env.*` com exceção pro `.env.example`.
5. **404 catch-all** adicionado (não estava no plano) — sem ele, rota inválida
   renderiza layout vazio sem feedback.

---

## Modelo do produto

Definido na sessão 1, depois de conversar. Vale fixar aqui porque molda o schema
inteiro:

- **É um catálogo pessoal.** Registro as cervejas que já bebi e dou nota. Cada
  conta vê apenas o próprio catálogo — não há leitura cruzada entre usuários.
- **`beers` é compartilhada, `reviews` é privada.** O catálogo de cervejas é um só
  pra todo mundo; a avaliação é individual e visível somente pro autor.
- **Não existe moderação.** Admin não aprova nada. Admin só adiciona, edita e
  remove cervejas do catálogo. Logo: **nenhuma coluna `status`** em `reviews`.
- **Ranking é pessoal.** A seção de mais avaliadas ordena as *minhas* notas —
  não é média entre usuários, não há agregado público.

Consequência prática: a RLS de `reviews` é uma policy só, e a superfície de
segurança fica pequena. Nada de view/RPC pra expor agregado, nada de trigger
protegendo estado de aprovação.

---

## Sessão 2 — Supabase: tabelas, RLS e seed

### 2.1 Criar as tabelas

Rodar no SQL Editor do dashboard. Sugestão de schema, expandindo o que está nos
TODOs de [src/lib/supabase.js](src/lib/supabase.js):

```sql
create extension if not exists "pgcrypto";

-- catálogo compartilhado: leitura pública, escrita só admin
create table public.beers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  brewery     text not null,
  style       text,
  abv         numeric(4,2) check (abv >= 0 and abv <= 100),
  logo_url    text,
  description text,
  created_at  timestamptz not null default now()
);

-- avaliação privada: cada conta só alcança as próprias linhas
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  beer_id     uuid not null references public.beers(id) on delete cascade,
  rating      int  not null check (rating between 1 and 5),
  flavor      int  check (flavor between 1 and 5),
  bitterness  int  check (bitterness between 1 and 5),
  notes       text,
  created_at  timestamptz not null default now(),
  unique (user_id, beer_id)   -- uma review por pessoa por cerveja
);

-- pro ranking pessoal (minhas melhores) e pro "já bebi?" na home
create index on public.reviews (user_id, rating desc);
```

Sem `status`: era a coluna da moderação, que não existe mais.

Decidir antes de rodar: `flavor` e `bitterness` são **escala numérica** (assumi
`int 1–5` acima) ou **texto livre**? Escala numérica permite ordenar e filtrar
("minhas mais amargas"); texto livre é mais expressivo mas não agrega. Dá pra ter
os dois: escala pra ordenar + `notes` pro texto, que é o desenho acima.

Sobre o `unique (user_id, beer_id)`: com ele, cada cerveja tem no máximo uma nota
minha, e reavaliar é sobrescrever. Se quiser **histórico** ("bebi de novo em 2027 e
achei melhor"), remover o unique e passar a ordenar por `created_at` — mas então a
home precisa decidir qual nota mostrar (a última? a média das minhas?).

### 2.2 Resolver a role de admin

Bloqueia o guard `requiresAdmin`, que hoje lê um placeholder inseguro. Duas opções:

- **`app_metadata.role`** no JWT — zero queries, o guard funciona como já está
  escrito, e o usuário não consegue escrever nesse campo (só o servidor). Setar
  exige o dashboard ou service-role key, então não há auto-serviço — o que aqui é
  uma vantagem, não um custo.
- **Tabela `profiles`** com `role text` — mais flexível se um dia houver mais
  papéis, mas custa: tabela nova, trigger de signup, um `await` extra no guard,
  subselect em toda policy de `beers`, e a armadilha de auto-promoção via `update`.

**Recomendo `app_metadata`.** Sem moderação, "admin" é essencialmente você, dono do
catálogo — um valor setado uma vez no dashboard resolve. A opção `profiles` só se
paga se aparecerem papéis intermediários; o desenho atual não tem nenhum.

Se ainda assim preferir `profiles`:

```sql
create table public.profiles (
  id       uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  role     text not null default 'user' check (role in ('user','admin'))
);

-- trigger pra criar profile no signup
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

Se escolher `profiles`, ajustar `isAdmin` no store para buscar a row e o guard para
esperar esse fetch.

### 2.3 RLS policies

O bloco abaixo assume a variante `profiles`. Se for com `app_metadata` (a
recomendação da 2.2), `beers_admin_write` fica bem mais curta e sem subselect:

```sql
create policy "beers_admin_write" on public.beers
  for all to authenticated
  using      ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
```

…e as três linhas de `profiles` desaparecem junto com a tabela.

```sql
alter table public.beers    enable row level security;
alter table public.reviews  enable row level security;
alter table public.profiles enable row level security;

-- beers: leitura pública, escrita só admin
create policy "beers_select_all" on public.beers
  for select using (true);

create policy "beers_admin_write" on public.beers
  for all to authenticated
  using  (exists (select 1 from public.profiles p
                  where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p
                      where p.id = auth.uid() and p.role = 'admin'));

-- reviews: privadas. Uma policy cobre select/insert/update/delete.
create policy "reviews_own_only" on public.reviews
  for all to authenticated
  using      (user_id = auth.uid())   -- quais linhas eu alcanço
  with check (user_id = auth.uid());  -- o que eu posso gravar

-- profiles
create policy "profiles_select_own" on public.profiles
  for select using (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
```

Os dois lados da policy de `reviews` importam e fazem coisas diferentes: `using`
filtra o que eu consigo ler e alterar, `with check` impede que eu **grave** uma
linha com `user_id` de outra pessoa. Só com `using`, um insert com `user_id`
alheio passaria.

Nota sobre `profiles_update_own`: como está, a pessoa pode dar `update` na própria
row — inclusive na coluna `role`, se promovendo a admin. Ou restringir as colunas
(`grant update (username) on public.profiles to authenticated`, com a policy
apoiada nisso), ou não deixar `role` nessa tabela. Está no
[DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md) como item bloqueante de teste.

### 2.4 Seed

Popular `beers` com cervejas brasileiras (Colorado, Wäls, Bodebrown, Dádiva,
Zalaz, Seasons, Everbrew, Antuérpia…). Guardar como `supabase/seed.sql`
versionado, não como insert manual no dashboard — precisa ser repetível.

Definir onde ficam os `logo_url`: Supabase Storage (bucket público `beer-logos`)
ou URL externa. Storage é mais confiável; exige criar o bucket + policy de leitura.

### 2.5 Fechar o loop no front

Criar `.env.local` com as credenciais reais e conferir que o `console.warn` do
`lib/supabase.js` desaparece. Então:

**Home** — catálogo com as minhas notas embutidas. Um select só resolve, porque a
RLS de `reviews` já filtra pelo meu `user_id`; não precisa de `.eq('user_id', …)`
no cliente:

```js
const { data } = await supabase
  .from('beers')
  .select('*, reviews(rating, flavor, bitterness, notes)')
  .order('name')
// reviews[] vem vazio nas que eu não bebi → é esse o marcador de "já bebi?"
```

**Detalhe** — mesma query filtrada por `route.params.id`, mais o form de avaliação.
Como há `unique (user_id, beer_id)`, criar e editar é a mesma operação:

```js
await supabase.from('reviews').upsert(
  { beer_id, user_id: user.id, rating, flavor, bitterness, notes },
  { onConflict: 'user_id,beer_id' },
)
```

**Minhas melhores** — o ranking pessoal, direto do índice `(user_id, rating desc)`:

```js
const { data } = await supabase
  .from('reviews')
  .select('rating, beers(name, brewery, logo_url)')
  .order('rating', { ascending: false })
  .limit(10)
```

Vale um `stores/beers.js` pra cachear o catálogo entre navegações, e um
`stores/reviews.js` pras minhas notas — a home e o detalhe leem a mesma coisa.

Cuidado com um detalhe da RLS: com `reviews` privada, a home de quem **não está
logado** volta `reviews: []` em tudo, não erro. Ou seja, deslogado o catálogo
aparece como "nunca bebi nada" em vez de pedir login. Decidir se `/` exige auth
(`requiresAuth`) ou se mostra o catálogo puro com um convite pra entrar.

---

## Sessão 3 — Autenticação

### 3.1 Cadastro

`LoginPage` hoje só tem `signInWithPassword`. Adicionar `signUp`, como aba na mesma
página ou `/cadastro` separada. Decidir se **confirmação de e-mail** fica ligada:
ligada é mais seguro mas exige SMTP configurado e uma tela de "confira seu e-mail";
desligada dá sessão imediata e um onboarding mais curto.

### 3.2 Recuperação de senha

`resetPasswordForEmail` + rota `/redefinir-senha` que lê o token do fragment da URL
e chama `updateUser({ password })`.

### 3.3 Persistência de sessão

`persistSession: true` já está setado, e `onAuthStateChange` já está assinado.
Falta:

- **Evitar flash de conteúdo não-autenticado.** No primeiro paint, `user` é `null`
  até `fetchSession` resolver, então a navbar pisca "Entrar" pra quem está logado.
  Corrigir chamando `fetchSession()` em `main.js` antes do `mount`, ou usando
  `initialized` pra renderizar um skeleton na navbar.
- **Testar refresh de token** deixando a aba aberta além do TTL do access token.
- **Testar logout multi-aba** — deve funcionar via `onAuthStateChange`, confirmar.

### 3.4 Endurecer o guard

- Rota `/perfil` (`requiresAuth`) pra exercitar o redirect com `?redirect=`.
- Validar o `redirect`: hoje `router.replace(route.query.redirect || '/')` aceita
  qualquer string da query. Aceitar só paths internos começando com `/` e sem `//`.
- Cobrir o caso de sessão expirada durante a navegação (guard vê `isLoggedIn`
  cacheado mas o token já morreu) — a query falha com 401; tratar globalmente.

---

## Decisões técnicas ainda em aberto

| # | Decisão | Impacto |
| --- | --- | --- |
| 1 | `flavor`/`bitterness`: escala 1–5 ou texto livre? | Schema, form de review, ordenação |
| 2 | Role de admin: `app_metadata` (recomendado) ou `profiles`? | Guard, RLS, `isAdmin` |
| 3 | Uma review por cerveja, ou histórico de degustações? | O `unique (user_id, beer_id)` |
| 4 | `/` exige login, ou catálogo visível deslogado? | Guard da home (ver 2.5) |
| 5 | Quem não é admin pode sugerir cerveja nova? | Se sim, precisa de fluxo de sugestão |
| 6 | Confirmação de e-mail ligada? | Precisa SMTP + tela de espera |
| 7 | Logos: Supabase Storage ou URL externa? | Bucket + policy, upload no admin |
| 8 | TypeScript? | Migrar cedo é bem mais barato que depois |
| 9 | Testes (Vitest + Vue Test Utils)? | Guard e store são o que mais compensa cobrir |
| 10 | ESLint + Prettier? | Não instalados ainda |
| 11 | i18n ou pt-BR hardcoded? | Hoje as strings estão inline nos componentes |

**Resolvidas** — moderação de reviews (não existe: admin só gerencia `beers`) e
escopo do ranking (pessoal, sem média entre usuários). Ver *Modelo do produto*.

A #5 vale pensar cedo: num app pessoal, se só admin cadastra cerveja, toda cerveja
que você bebe e não está no catálogo te obriga a ir no `/admin` antes de avaliar.
Talvez o cadastro devesse ser livre pra quem está logado, e `/admin` sirva pra
curar/corrigir o que foi cadastrado.

---

## TODOs e débito técnico no código

Todos marcados com `TODO(escopo):` — `grep -rn "TODO(" src/`.

**Em [src/lib/supabase.js](src/lib/supabase.js)**
- `TODO(supabase)` ×3 — schema de `beers`, de `reviews`, e RLS.

**Em [src/stores/auth.js](src/stores/auth.js)**
- `TODO(auth)` — origem da role de admin. Hoje `isAdmin` lê
  `app_metadata.role` **ou** `user_metadata.role`. Aceitar `user_metadata` é
  escalada de privilégio: a pessoa edita o próprio `user_metadata` via
  `updateUser({ data: { role: 'admin' } })` e se promove.
  Placeholder de dev — item 🔴 **bloqueante** no
  [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md).
  A defesa de verdade é a RLS, não o guard do router.

**Em [src/pages/](src/pages/)**
- `HomePage.vue` — `TODO(catálogo)`: listar cervejas marcando as que já bebi + a
  minha nota. `TODO(ranking)`: seção "minhas melhores".
- `BeerDetailPage.vue` — `TODO(catálogo)`: buscar cerveja por id.
  `TODO(avaliação)`: carregar/criar/editar a MINHA review (upsert).
- `LoginPage.vue` — `TODO(auth)`: signUp e recuperação de senha.
- `AdminPage.vue` — `TODO(admin)`: CRUD de `beers`. Sem moderação.

**Débito não marcado no código**
- Nenhum estado de `loading`/`error` nas páginas de dado — hoje não há fetch, mas
  precisa antes de existir.
- `redirect` da query não validado (ver 3.4).
- Sem ESLint/Prettier, sem testes, sem CI.
- `README.md` é o boilerplate do Vite; reescrever com setup e env vars.
- Flash de conteúdo não-autenticado no primeiro paint (ver 3.3).
- [plano.md](plano.md) é o briefing original da sessão 1 e ficou desatualizado no
  schema (lista `status` em `reviews`, `flavor`/`bitterness` como texto). Mantido
  como registro histórico — **este arquivo é a fonte de verdade** do schema.
