-- AIHB/SC P0 17/12/2026: Pix direto na conta da associação (sem Asaas).
-- Rodar DEPOIS da 0008 (payment_settings) no SQL Editor do Supabase aihb-sc.
-- Fluxo: comprador paga Pix na chave da associação, envia comprovante no
-- WhatsApp, associação confirma nome/recebimento no admin e só então o
-- pedido vira 'pago' e o QR de entrada valida no check-in.

alter table public.payment_settings add column if not exists whatsapp_number text;
alter table public.payment_settings add column if not exists pix_receiver_name text;
insert into public.payment_settings(id) values(1) on conflict(id) do nothing;
-- Número informado pela CEO/Criador em 17/12/2026 (botão de comprovante).
update public.payment_settings
   set whatsapp_number = coalesce(nullif(whatsapp_number,''), '5548998431666'),
       asaas_api_key = null,
       asaas_webhook_token = null,
       updated_at = now()
 where id = 1;

alter table public.event_orders add column if not exists payment_confirmed_at timestamptz;
alter table public.event_orders add column if not exists payment_confirmed_by uuid;
alter table public.event_orders add column if not exists payment_confirmed_name text;

-- Dados públicos de pagamento para o comprador (chave Pix é pública por natureza:
-- é para onde ele paga; nenhum segredo/gateway aqui).
create or replace function public.get_public_payment_settings()
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'pix_key', pix_key,
    'pix_key_type', pix_key_type,
    'pix_receiver_name', pix_receiver_name,
    'whatsapp_number', whatsapp_number
  ) from public.payment_settings where id = 1
$$;
revoke all on function public.get_public_payment_settings() from public;
grant execute on function public.get_public_payment_settings() to anon, authenticated;

-- Confirmação manual da associação (admin/equipe) após conferir o comprovante
-- no WhatsApp e o recebimento na conta. Só pedido pendente e não apagado vira pago.
create or replace function public.confirm_event_order_payment(p_order uuid, p_payer_name text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','team')) then
    return jsonb_build_object('ok', false, 'reason', 'not_team');
  end if;
  update public.event_orders
     set status = 'pago',
         payment_confirmed_at = now(),
         payment_confirmed_by = auth.uid(),
         payment_confirmed_name = nullif(trim(coalesce(p_payer_name,'')), '')
   where id = p_order and status = 'pendente' and deleted_at is null
  returning * into o;
  if not found then
    select * into o from public.event_orders where id = p_order;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    return jsonb_build_object('ok', false, 'reason', 'not_pending', 'status', o.status);
  end if;
  return jsonb_build_object('ok', true, 'status', o.status, 'qr_code', o.qr_code,
    'payment_confirmed_at', o.payment_confirmed_at);
end $$;
revoke all on function public.confirm_event_order_payment(uuid,text) from public, anon;
grant execute on function public.confirm_event_order_payment(uuid,text) to authenticated;
