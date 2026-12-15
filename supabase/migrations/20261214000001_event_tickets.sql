-- AIHB/SC — ingressos do evento 20/12/2026 (Asaas-ready, NÃO aplicar sem ordem)
-- Preços/capacidades são placeholders editáveis (src/lib/event.ts espelha aqui).
create table if not exists public.event_tickets (
  id text primary key,
  name text not null,
  price numeric(10,2) not null check (price > 0),
  capacity int not null check (capacity > 0),
  sold int not null default 0 check (sold >= 0)
);
insert into public.event_tickets (id, name, price, capacity) values
  ('lote1', '1º lote', 50, 100),
  ('lote2', '2º lote', 70, 100),
  ('vip', 'VIP', 120, 30)
on conflict (id) do nothing;

create table if not exists public.event_orders (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null references public.event_tickets(id),
  name text not null,
  email text not null,
  phone text,
  cpf text,
  passport text,
  status text not null default 'pendente' check (status in ('pendente','pago','cancelado','reembolsado')),
  asaas_id text,
  qr_code uuid not null unique default gen_random_uuid(),
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.event_tickets enable row level security;
alter table public.event_orders enable row level security;

-- Lotes são públicos (preço/disponibilidade); pedidos só via Edge Function
-- (service_role) ou equipe autenticada — nada de leitura anon de pedidos.
drop policy if exists "event_tickets_read" on public.event_tickets;
create policy "event_tickets_read" on public.event_tickets
  for select to anon, authenticated using (true);

drop policy if exists "event_orders_team" on public.event_orders;
create policy "event_orders_team" on public.event_orders
  for all to authenticated using (true) with check (true);

-- Reserva atômica: só vende se ainda houver capacidade.
create or replace function public.reserve_event_ticket(p_ticket text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.event_tickets set sold = sold + 1
  where id = p_ticket and sold < capacity;
  return found;
end $$;
revoke all on function public.reserve_event_ticket(text) from public, anon, authenticated;
