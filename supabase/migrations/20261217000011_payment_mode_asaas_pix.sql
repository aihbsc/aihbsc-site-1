-- AIHB/SC P0 17/12/2026: modo de pagamento trocável no admin.
-- payment_mode='asaas'     -> checkout usa dados Asaas cadastrados (chave/token).
-- payment_mode='pix_manual'-> Pix direto na chave da associação + comprovante
--                             no WhatsApp + confirmação manual no admin.
-- Trocar o modo NUNCA apaga os dados do outro modo.
-- Rodar DEPOIS da 0010 no SQL Editor do Supabase aihb-sc.

alter table public.payment_settings
  add column if not exists payment_mode text not null default 'pix_manual';

alter table public.payment_settings
  drop constraint if exists payment_settings_payment_mode_check;
alter table public.payment_settings
  add constraint payment_settings_payment_mode_check
  check (payment_mode in ('asaas','pix_manual'));

insert into public.payment_settings(id) values(1) on conflict(id) do nothing;
update public.payment_settings
   set payment_mode = 'pix_manual'
 where id = 1 and payment_mode not in ('asaas','pix_manual');

-- Edge Functions usam service_role: garantir acesso (RLS continua fechada
-- para anon/authenticated; nenhum segredo volta ao frontend).
grant select, insert, update on public.payment_settings to service_role;
grant select, insert on public.payment_settings_audit to service_role;
grant usage, select on sequence public.payment_settings_audit_id_seq to service_role;

-- Dados públicos para o comprador: modo ativo + Pix/WhatsApp do modo manual.
-- Chave API/token Asaas NUNCA entram aqui.
create or replace function public.get_public_payment_settings()
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'payment_mode', coalesce(payment_mode,'pix_manual'),
    'pix_key', pix_key,
    'pix_key_type', pix_key_type,
    'pix_receiver_name', pix_receiver_name,
    'whatsapp_number', whatsapp_number
  ) from public.payment_settings where id = 1
$$;
revoke all on function public.get_public_payment_settings() from public;
grant execute on function public.get_public_payment_settings() to anon, authenticated;

notify pgrst, 'reload schema';
