-- Status do pedido para tela Pix (convidado consulta pelo id do pedido).
create or replace function public.get_event_order_status(p_order uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders;
begin
  select * into o from public.event_orders where id=p_order;
  if not found then return jsonb_build_object('ok',false); end if;
  return jsonb_build_object('ok',true,'status',o.status,
    'qr_code',case when o.status='pago' then o.qr_code else null end,
    'checked_at',o.checked_at);
end $$;
revoke all on function public.get_event_order_status(uuid) from public;
grant execute on function public.get_event_order_status(uuid) to anon,authenticated;

-- Check-in devolve TODAS as informações da compra para o administrador.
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
  if o.status='pago' and not was_used then
    update public.event_orders set checked_at=now(), updated_at=now()
     where id=o.id and checked_at is null returning * into o;
    was_used := false;
  end if;
  return jsonb_build_object(
    'ok', o.status='pago' and not was_used,
    'reason', case when o.status<>'pago' then 'not_paid'
                   when was_used then 'already_used' else 'checked_in' end,
    'name',o.name,'companion_name',o.companion_name,'email',o.email,
    'phone',o.phone,'cpf',o.cpf,'passport',o.passport,
    'amount',o.amount,'status',o.status,'created_at',o.created_at,
    'checked_at',o.checked_at,'qr_code',o.qr_code,'asaas_id',o.asaas_id,
    'event',ev.title,'event_starts_at',ev.starts_at,'venue',ev.venue,
    'ticket',tt.name,'admits',coalesce(tt.admits,1),'perks',tt.perks);
end $$;
revoke all on function public.checkin_event_order(uuid) from public,anon;
grant execute on function public.checkin_event_order(uuid) to authenticated;
