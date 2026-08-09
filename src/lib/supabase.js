import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Indica se as env vars do Supabase estão presentes.
 * Sem elas o app continua rodando (útil pra dev de UI), mas as chamadas
 * de auth/banco ficam desabilitadas — checar essa flag antes de usar `supabase`.
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

if (!isSupabaseConfigured) {
  console.warn(
    '[JáBebi] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não definidas. ' +
      'Copie .env.example para .env.local e preencha. Auth e banco estão desabilitados.',
  )
}

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null

// Modelo: catálogo pessoal. `beers` é compartilhada (só admin escreve),
// `reviews` é privada por usuário — cada pessoa vê apenas as suas.
// Não existe moderação: a review nasce válida e visível só pro autor.

// TODO(supabase): criar tabela `beers`  -- catálogo compartilhado
//   id uuid pk default gen_random_uuid()
//   name text not null
//   brewery text not null
//   style text
//   abv numeric(4,2)
//   logo_url text
//   description text
//   created_at timestamptz default now()
// TODO(supabase): criar tabela `reviews`  -- privada por usuário
//   id uuid pk default gen_random_uuid()
//   user_id uuid references auth.users on delete cascade
//   beer_id uuid references beers on delete cascade
//   rating int 1..5 not null
//   flavor int 1..5
//   bitterness int 1..5
//   notes text
//   created_at timestamptz default now()
//   unique (user_id, beer_id)
// TODO(supabase): configurar RLS manualmente
//   beers:   select público; insert/update/delete só admin
//   reviews: uma policy `for all using (user_id = auth.uid())` — não há
//            leitura cruzada entre contas nem estado de aprovação
