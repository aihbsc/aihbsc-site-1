-- AIHB/SC — mensagens do formulário de contato
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 160),
  phone text check (phone is null or char_length(phone) <= 30),
  subject text not null check (char_length(subject) between 2 and 160),
  message text not null check (char_length(message) between 5 and 4000),
  language text not null default 'pt' check (language in ('pt','ht','fr')),
  status text not null default 'new' check (status in ('new','read','answered','archived')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

-- Visitante pode enviar; ninguém lê pela chave pública.
drop policy if exists "contact_insert_public" on public.contact_messages;
create policy "contact_insert_public"
  on public.contact_messages for insert
  to anon, authenticated
  with check (true);

-- Leitura/gestão apenas para usuários autenticados (equipe).
drop policy if exists "contact_select_team" on public.contact_messages;
create policy "contact_select_team"
  on public.contact_messages for select
  to authenticated
  using (true);

drop policy if exists "contact_update_team" on public.contact_messages;
create policy "contact_update_team"
  on public.contact_messages for update
  to authenticated
  using (true) with check (true);
