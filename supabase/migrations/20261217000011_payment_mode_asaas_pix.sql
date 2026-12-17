-- AIHB/SC P0 17/12/2026: modo de pagamento trocável no admin.
-- PADRÃO ATIVO: 'asaas' (API antiga, secrets ASAAS_API_KEY/ASAAS_WEBHOOK_TOKEN
-- já cadastrados no servidor). Switcher só alterna: desativar a API ativa o
-- Pix manual; desativar o Pix manual ativa a API. Nunca apaga dados.
-- payment_mode='asaas'     -> checkout Pix automático Asaas (secrets servidor).
-- payment_mode='pix_manual'-> Pix direto + comprovante WhatsApp + confirmação.
-- Rodar DEPOIS da 0010 no SQL Editor do Supabase aihb-sc.

alter table public.payment_settings
  add column if not exists payment_mode text not null default 'asaas';
alter table public.payment_settings
  alter column payment_mode set default 'asaas';

alter table public.payment_settings
  drop constraint if exists payment_settings_payment_mode_check;
alter table public.payment_settings
  add constraint payment_settings_payment_mode_check
  check (payment_mode in ('asaas','pix_manual'));

insert into public.payment_settings(id) values(1) on conflict(id) do nothing;
update public.payment_settings
   set payment_mode = 'asaas'
 where id = 1 and payment_mode not in ('asaas','pix_manual');

grant select, insert, update on public.payment_settings to service_role;
grant select, insert on public.payment_settings_audit to service_role;
grant usage, select on sequence public.payment_settings_audit_id_seq to service_role;

create or replace function public.get_public_payment_settings()
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'payment_mode', coalesce(payment_mode,'asaas'),
    'pix_key', pix_key,
    'pix_key_type', pix_key_type,
    'pix_receiver_name', pix_receiver_name,
    'whatsapp_number', whatsapp_number
  ) from public.payment_settings where id = 1
$$;
revoke all on function public.get_public_payment_settings() from public;
grant execute on function public.get_public_payment_settings() to anon, authenticated;

notify pgrst, 'reload schema';
