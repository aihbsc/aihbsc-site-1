-- Apagar/Arquivar cadastrados + configurações Asaas/Pix (P0 15/12/2026)
-- NÃO executada ainda: rodar no SQL Editor do Supabase da associação.
alter table public.event_orders add column if not exists archived_at timestamptz;
alter table public.event_orders add column if not exists deleted_at timestamptz;
create index if not exists event_orders_archived_idx on public.event_orders(archived_at) where archived_at is not null;
create index if not exists event_orders_deleted_idx on public.event_orders(deleted_at) where deleted_at is not null;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;

-- Arquivar: só sai da lista principal do admin; usuário continua vendo normal.
create or replace function public.set_order_archived(p_order uuid, p_archived boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then return jsonb_build_object('ok',false,'reason','not_admin'); end if;
  update public.event_orders set archived_at = case when p_archived then now() else null end, updated_at=now()
   where id=p_order and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true,'archived',p_archived);
end $$;
revoke all on function public.set_order_archived(uuid,boolean) from public,anon;
grant execute on function public.set_order_archived(uuid,boolean) to authenticated;

-- Apagar (soft delete): some do admin, QR invalida, usuário vê "removido" no histórico.
-- Registro fica no banco para auditoria/financeiro; nunca apaga de verdade pedido pago.
create or replace function public.delete_event_order(p_order uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then return jsonb_build_object('ok',false,'reason','not_admin'); end if;
  update public.event_orders set deleted_at=now(), archived_at=null, updated_at=now()
   where id=p_order and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.delete_event_order(uuid) from public,anon;
grant execute on function public.delete_event_order(uuid) to authenticated;

-- Status público: pedido apagado não devolve QR.
create or replace function public.get_event_order_status(p_order uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders;
begin
  select * into o from public.event_orders where id=p_order;
  if not found then return jsonb_build_object('ok',false); end if;
  if o.deleted_at is not null then return jsonb_build_object('ok',true,'status','removido','qr_code',null,'checked_at',o.checked_at); end if;
  return jsonb_build_object('ok',true,'status',o.status,
    'qr_code',case when o.status='pago' then o.qr_code else null end,'checked_at',o.checked_at);
end $$;
revoke all on function public.get_event_order_status(uuid) from public;
grant execute on function public.get_event_order_status(uuid) to anon,authenticated;

-- Check-in: QR de pedido apagado é negado (reason 'removed'); arquivado entra normal.
create or replace function public.checkin_event_order(p_qr uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders; ev public.events; tt public.ticket_types; was_used boolean;
begin
  if not public.is_team() then raise exception 'forbidden'; end if;
  select * into o from public.event_orders where qr_code=p_qr;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  select * into ev from public.events where id=o.event_id;
  select * into tt from public.ticket_types where id=o.ticket_type_id;
  was_used := o.checked_at is not null;
  if o.deleted_at is null and o.status='pago' and not was_used then
    update public.event_orders set checked_at=now(), updated_at=now()
     where id=o.id and checked_at is null returning * into o;
    was_used := false;
  end if;
  return jsonb_build_object(
    'ok', o.deleted_at is null and o.status='pago' and not was_used,
    'reason', case when o.deleted_at is not null then 'removed'
                   when o.status<>'pago' then 'not_paid'
                   when was_used then 'already_used' else 'checked_in' end,
    'name',o.name,'companion_name',o.companion_name,'email',o.email,
    'phone',o.phone,'cpf',o.cpf,'passport',o.passport,
    'amount',o.amount,'status',case when o.deleted_at is not null then 'removido' else o.status end,
    'created_at',o.created_at,'checked_at',o.checked_at,'qr_code',o.qr_code,'asaas_id',o.asaas_id,
    'event',ev.title,'event_starts_at',ev.starts_at,'venue',ev.venue,
    'ticket',tt.name,'admits',coalesce(tt.admits,1),'perks',tt.perks);
end $$;
revoke all on function public.checkin_event_order(uuid) from public,anon;
grant execute on function public.checkin_event_order(uuid) to authenticated;

-- Configurações de pagamento: SOMENTE server-side (service_role / Edge Function).
-- Sem policies = anon/authenticated não leem nem escrevem; valores nunca voltam ao frontend.
create table if not exists public.payment_settings (
  id int primary key default 1 check (id=1),
  asaas_api_key text, asaas_webhook_token text, pix_key text, pix_key_type text,
  updated_at timestamptz not null default now(), updated_by uuid
);
alter table public.payment_settings enable row level security;
revoke all on public.payment_settings from public,anon,authenticated;
create table if not exists public.payment_settings_audit (
  id bigint generated always as identity primary key,
  field text not null, action text not null, actor uuid, created_at timestamptz not null default now()
);
alter table public.payment_settings_audit enable row level security;
revoke all on public.payment_settings_audit from public,anon,authenticated;
insert into public.payment_settings(id) values(1) on conflict(id) do nothing;
