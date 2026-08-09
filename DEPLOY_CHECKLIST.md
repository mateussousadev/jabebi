# JáBebi — Checklist de Deploy

Percorrer **antes** de cada deploy pra produção. Os itens de 🔴 **Bloqueia deploy**
não são negociáveis: com qualquer um deles aberto, não sobe.

---

## 🔴 Bloqueia deploy

- [ ] **Remover o braço `user_metadata.role` do `isAdmin`.**
      Em [src/stores/auth.js](src/stores/auth.js), `isAdmin` hoje aceita
      `user_metadata.role === 'admin'`. Esse campo é gravável pelo próprio usuário
      (`supabase.auth.updateUser({ data: { role: 'admin' } })` no console do
      navegador), então **qualquer conta se promove a admin sozinha**. É placeholder
      de dev. Deixar só `app_metadata.role` ou a consulta em `profiles`.

- [ ] **RLS habilitada em todas as tabelas** (`beers`, `reviews`, `profiles`).
      Sem RLS, a anon key lê e escreve a tabela inteira — ela vai pro bundle e é
      pública por design. Conferir no dashboard: Table Editor mostra um aviso em
      tabela exposta sem RLS.

- [ ] **Testar a RLS como usuário comum, não só como admin.**
      Logar com uma conta sem privilégio e tentar: ler a review de outra conta,
      escrever em `beers`, inserir review com `user_id` alheio. Tudo deve falhar.
      O guard do router não protege dados — só esconde telas. A defesa é a RLS.

- [ ] **Se a role de admin ficar em `profiles`: bloquear auto-promoção.**
      Uma policy de `update` na própria row de `profiles` inclui a coluna `role` —
      a pessoa se promove a admin com um update. Restringir as colunas atualizáveis
      (`grant update (username) on public.profiles to authenticated`) ou tirar
      `role` dessa tabela. Testar: logado como usuário comum, tentar
      `update profiles set role = 'admin' where id = auth.uid()` — deve falhar.

- [ ] **Nenhuma `service_role` key no front.** Só `VITE_SUPABASE_ANON_KEY`.
      Tudo com prefixo `VITE_` entra no bundle em texto claro.
      Verificar: `npm run build && grep -ri "service_role\|secret" dist/`

- [ ] **`.env` / `.env.local` fora do git.** Já cobertos pelo `.gitignore`.
      Verificar: `git status --porcelain --ignored | grep env`

- [ ] **Env vars configuradas no Cloudflare Pages** (Settings > Environment
      variables), pra Production **e** Preview. `VITE_SUPABASE_URL` e
      `VITE_SUPABASE_ANON_KEY`. Faltando, o app sobe mas com auth desabilitada e
      um `console.warn` — falha silenciosa, fácil de não notar.

---

## Build e configuração

- [ ] `npm run build` passa sem erro nem warning novo.
- [ ] `npm run preview` — navegar todas as rotas no bundle de produção, não só no dev.
- [ ] **`public/_redirects` presente** com `/*  /index.html  200`.
      Sem ele, recarregar em `/cerveja/algum-id` dá 404 (history mode).
      Testar deep-link **direto na URL**, não clicando pela navbar.
- [ ] Console do navegador limpo em produção — sem warning do Supabase, sem erro de Vue.
- [ ] Build de produção com Node na mesma major do dev (hoje 22.x).
      Setar `NODE_VERSION` nas env vars do Pages.

## Supabase

- [ ] Migrations aplicadas e versionadas em `supabase/` — não SQL solto no dashboard.
- [ ] Seed de cervejas aplicado.
- [ ] **Redirect URLs do Auth** (Authentication > URL Configuration) incluem o
      domínio de produção. Ficar só com `localhost` quebra confirmação de e-mail e
      reset de senha em produção.
- [ ] Site URL apontando pro domínio real.
- [ ] Se houver bucket de logos: policy de leitura pública configurada.
- [ ] Backup / point-in-time recovery conferido antes do primeiro dado real.

## Funcional

- [ ] Login, logout e cadastro funcionando no domínio de produção.
- [ ] Sessão sobrevive a refresh (F5) e a fechar/reabrir a aba.
- [ ] `/admin` inacessível logado como usuário comum **e** deslogado.
- [ ] Uma conta não vê nem edita a avaliação de outra.
- [ ] 404 renderiza pra rota inexistente.
- [ ] Layout conferido em viewport de celular.

## Antes de expor pra outras pessoas

- [ ] Validar o `redirect` da query em [src/pages/LoginPage.vue](src/pages/LoginPage.vue) —
      hoje aceita qualquer string; aceitar só path interno (`/`, sem `//`).
- [ ] Rate limit do Auth conferido (Supabase tem defaults, saber quais são).
- [ ] Tratamento global de 401 — sessão expirada durante a navegação.

---

## Nota de manutenção

Ao concluir um item 🔴, **não** marque e siga: confirme com o teste indicado ao lado.
Um checkbox marcado por otimismo é pior que um em branco, porque para de chamar atenção.
