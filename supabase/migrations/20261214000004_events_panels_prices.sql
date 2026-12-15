-- AIHB/SC — eventos gerenciáveis, painéis e preços oficiais (14/12/2026)
-- Solteiro R$29,90 · Casal R$54,90 (2 pessoas) · VIP R$129,90
-- (comidas e bebidas exclusivas). Tudo no banco; nada em localStorage.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(trim(title)) >= 3),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue text not null default 'Local a confirmar',
  rules text not null default 'Documento com foto na entrada. QR Code único por compra.',
  status text not null default 'draft' check (status in ('draft','published','cancelled','finished')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text not null default '',
  perks text[] not null default '{}',
  price numeric(10,2) not null check (price > 0),
  capacity int not null check (capacity > 0),
  sold int not null default 0 check (sold >= 0 and sold <= capacity),
  admits int not null default 1 check (admits between 1 and 20),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

alter table public.event_orders
  add column if not exists event_id uuid references public.events(id) on delete restrict,
  add column if not exists ticket_type_id uuid references public.ticket_types(id) on delete restrict,
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists companion_name text,
  add column if not exists amount numeric(10,2),
  add column if not exists updated_at timestamptz not null default now();
alter table public.event_orders alter column ticket_id drop not null;

-- Evento atual (20/12/2026) como registro gerenciável no banco.
insert into public.events (slug,title,description,starts_at,venue,status,rules)
values (
  'evento-aihbsc-20-dezembro-2026',
  'Evento AIHB/SC — 20 de dezembro',
  'Uma noite de celebração, música e encontro da comunidade. Garanta seu ingresso: escolha Solteiro, Casal ou VIP, preencha seus dados e pague com Pix ou cartão.',
  '2026-12-20 20:00:00-03'::timestamptz,
  'Local a confirmar',
  'published',
  'Documento com foto na entrada. QR Code único por compra. Ingresso Casal vale para 2 pessoas. Reembolso conforme as regras do organizador.'
)
on conflict (slug) do update set
  title=excluded.title, description=excluded.description,
  starts_at=excluded.starts_at, status='published', updated_at=now();

insert into public.ticket_types (event_id,name,description,perks,price,capacity,admits,sort_order)
select e.id, v.name, v.description, v.perks, v.price, v.capacity, v.admits, v.sort_order
from public.events e
cross join (values
  ('Solteiro','Entrada individual',array['Entrada no evento','QR Code da compra'],29.90,100,1,1),
  ('Casal','Entrada para 2 pessoas',array['Entrada para 2 pessoas','QR Code único do casal'],54.90,100,2,2),
  ('VIP','Experiência VIP',array['Entrada no evento','Comidas exclusivas','Bebidas exclusivas','QR Code da compra'],129.90,30,1,3)
) as v(name,description,perks,price,capacity,admits,sort_order)
where e.slug='evento-aihbsc-20-dezembro-2026'
on conflict (event_id,name) do update set
  description=excluded.description, perks=excluded.perks, price=excluded.price,
  admits=excluded.admits, sort_order=excluded.sort_order, active=true, updated_at=now();

-- Backfill de pedidos legados (se existirem) para o evento/tipos novos.
update public.event_orders o set
  event_id=e.id,
  ticket_type_id=t.id,
  amount=coalesce(o.amount,t.price)
from public.events e
join public.ticket_types t on t.event_id=e.id
where e.slug='evento-aihbsc-20-dezembro-2026'
  and o.event_id is null
  and t.name=case o.ticket_id when 'lote2' then 'Casal' when 'vip' then 'VIP' else 'Solteiro' end;

-- Espelho legado (event-checkout antigo) com preços oficiais.
update public.event_tickets set name='Solteiro', price=29.90 where id='lote1';
update public.event_tickets set name='Casal', price=54.90 where id='lote2';
update public.event_tickets set name='VIP', price=129.90 where id='vip';

create index if not exists events_status_starts_idx on public.events(status,starts_at);
create index if not exists ticket_types_event_idx on public.ticket_types(event_id,sort_order);
create index if not exists event_orders_event_idx on public.event_orders(event_id,created_at desc);
create index if not exists event_orders_user_idx on public.event_orders(user_id,created_at desc);
create index if not exists event_orders_email_idx on public.event_orders(lower(email));

alter table public.events enable row level security;
alter table public.ticket_types enable row level security;

drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events for select to anon,authenticated
  using (status='published' or public.is_team());
drop policy if exists events_admin_insert on public.events;
create policy events_admin_insert on public.events for insert to authenticated
  with check (public.is_admin());
drop policy if exists events_admin_update on public.events;
create policy events_admin_update on public.events for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists events_admin_delete on public.events;
create policy events_admin_delete on public.events for delete to authenticated
  using (public.is_admin());

drop policy if exists ticket_types_public_read on public.ticket_types;
create policy ticket_types_public_read on public.ticket_types for select to anon,authenticated
  using (active or public.is_team());
drop policy if exists ticket_types_admin_insert on public.ticket_types;
create policy ticket_types_admin_insert on public.ticket_types for insert to authenticated
  with check (public.is_admin());
drop policy if exists ticket_types_admin_update on public.ticket_types;
create policy ticket_types_admin_update on public.ticket_types for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists ticket_types_admin_delete on public.ticket_types;
create policy ticket_types_admin_delete on public.ticket_types for delete to authenticated
  using (public.is_admin());

grant select on public.events, public.ticket_types to anon, authenticated;
grant insert,update,delete on public.events, public.ticket_types to authenticated;

-- Painel do usuário: lê só as próprias compras (team/admin lê todas).
drop policy if exists event_orders_team on public.event_orders;
drop policy if exists event_orders_own_or_team on public.event_orders;
create policy event_orders_own_or_team on public.event_orders for select to authenticated
  using (user_id=auth.uid() or public.is_team());
grant select on public.event_orders to authenticated;

-- Ao criar conta com e-mail confirmado, vincula compras feitas como visitante.
create or replace function public.claim_my_event_orders()
returns int language plpgsql security definer set search_path=public,auth as $$
declare n int;
begin
  if auth.uid() is null then return 0; end if;
  if not exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null) then return 0; end if;
  update public.event_orders o set user_id=auth.uid(), updated_at=now()
  where o.user_id is null
    and lower(o.email)=lower((select u.email from auth.users u where u.id=auth.uid()));
  get diagnostics n=row_count;
  return n;
end $$;
revoke all on function public.claim_my_event_orders() from public,anon;
grant execute on function public.claim_my_event_orders() to authenticated;

-- Cadastro/checkout sem cobrança ativa: grava pedido pendente NO BANCO
-- (nunca localStorage), sem marcar pago e sem consumir capacidade.
create or replace function public.create_event_order(
  p_event_id uuid, p_ticket_type_id uuid, p_name text, p_email text,
  p_phone text default null, p_cpf text default null,
  p_passport text default null, p_companion_name text default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare t public.ticket_types; e public.events; o public.event_orders;
begin
  if char_length(trim(coalesce(p_name,'')))<2 or position('@' in coalesce(p_email,''))=0 then
    raise exception 'invalid_buyer';
  end if;
  select * into e from public.events where id=p_event_id and status='published';
  if not found then raise exception 'event_not_available'; end if;
  select * into t from public.ticket_types
   where id=p_ticket_type_id and event_id=p_event_id and active;
  if not found then raise exception 'ticket_not_available'; end if;
  if t.sold>=t.capacity then raise exception 'sold_out'; end if;
  if t.admits>1 and char_length(trim(coalesce(p_companion_name,'')))<2 then
    raise exception 'companion_required';
  end if;
  insert into public.event_orders(
    event_id,ticket_type_id,user_id,name,email,phone,cpf,passport,
    companion_name,amount,status)
  values(p_event_id,p_ticket_type_id,auth.uid(),trim(p_name),lower(trim(p_email)),
    nullif(trim(coalesce(p_phone,'')),''),nullif(regexp_replace(coalesce(p_cpf,''),'\D','','g'),''),
    nullif(trim(coalesce(p_passport,'')),''),nullif(trim(coalesce(p_companion_name,'')),''),
    t.price,'pendente')
  returning * into o;
  return jsonb_build_object('id',o.id,'qr_code',o.qr_code,'status',o.status,
    'amount',o.amount,'event_id',o.event_id,'ticket_type_id',o.ticket_type_id);
end $$;
revoke all on function public.create_event_order(uuid,uuid,text,text,text,text,text,text) from public;
grant execute on function public.create_event_order(uuid,uuid,text,text,text,text,text,text) to anon,authenticated;

-- Reserva atômica por tipo de ingresso (Edge Function/service_role).
create or replace function public.reserve_ticket_type(p_ticket_type uuid)
returns boolean language plpgsql security definer set search_path=public as $$
begin
  update public.ticket_types set sold=sold+1, updated_at=now()
  where id=p_ticket_type and active and sold<capacity;
  return found;
end $$;
revoke all on function public.reserve_ticket_type(uuid) from public,anon,authenticated;

create or replace function public.release_ticket_type(p_ticket_type uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.ticket_types set sold=greatest(sold-1,0), updated_at=now()
  where id=p_ticket_type;
end $$;
revoke all on function public.release_ticket_type(uuid) from public,anon,authenticated;

-- Check-in devolve também evento/tipo/acompanhante para a porta.
create or replace function public.checkin_event_order(p_qr uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders; ev text; tt text; adm int;
begin
  if not public.is_team() then raise exception 'forbidden'; end if;
  update public.event_orders set checked_at=now(), updated_at=now()
   where qr_code=p_qr and status='pago' and checked_at is null returning * into o;
  if found then
    select title into ev from public.events where id=o.event_id;
    select name,admits into tt,adm from public.ticket_types where id=o.ticket_type_id;
    return jsonb_build_object('ok',true,'name',o.name,'companion_name',o.companion_name,
      'event',ev,'ticket',tt,'admits',coalesce(adm,1),'checked_at',o.checked_at);
  end if;
  select * into o from public.event_orders where qr_code=p_qr;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  if o.status<>'pago' then
    return jsonb_build_object('ok',false,'reason','not_paid','name',o.name,'status',o.status);
  end if;
  return jsonb_build_object('ok',false,'reason','already_used','name',o.name,'checked_at',o.checked_at);
end $$;
revoke all on function public.checkin_event_order(uuid) from public,anon;
grant execute on function public.checkin_event_order(uuid) to authenticated;
