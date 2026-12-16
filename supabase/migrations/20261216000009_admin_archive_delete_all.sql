-- AIHB/SC 16/12/2026: arquivar/apagar livres no admin (contatos/notificações, usuários, cadastros)
-- Rodar no SQL Editor do Supabase da associação (depois da 0008).
-- Contatos: status 'archived' já existe; falta poder apagar (equipe).
grant delete on public.contact_messages to authenticated;
drop policy if exists contact_delete_team on public.contact_messages;
create policy contact_delete_team on public.contact_messages for delete to authenticated using(public.is_team());
-- Usuários: arquivar/apagar (soft) no perfil.
alter table public.profiles add column if not exists archived_at timestamptz;
alter table public.profiles add column if not exists deleted_at timestamptz;
create or replace function public.set_user_archived(p_user uuid, p_archived boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_team() then return jsonb_build_object('ok',false,'reason','not_team'); end if;
  if p_user = auth.uid() then return jsonb_build_object('ok',false,'reason','self'); end if;
  update public.profiles set archived_at = case when p_archived then now() else null end, updated_at=now()
   where id=p_user and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true,'archived',p_archived);
end $$;
revoke all on function public.set_user_archived(uuid,boolean) from public,anon;
grant execute on function public.set_user_archived(uuid,boolean) to authenticated;
create or replace function public.delete_user_profile(p_user uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_team() then return jsonb_build_object('ok',false,'reason','not_team'); end if;
  if p_user = auth.uid() then return jsonb_build_object('ok',false,'reason','self'); end if;
  update public.profiles set deleted_at=now(), archived_at=null, role='member', updated_at=now()
   where id=p_user and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.delete_user_profile(uuid) from public,anon;
grant execute on function public.delete_user_profile(uuid) to authenticated;
-- Cadastros: arquivar/apagar livres para equipe (não só admin).
create or replace function public.set_order_archived(p_order uuid, p_archived boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_team() then return jsonb_build_object('ok',false,'reason','not_team'); end if;
  update public.event_orders set archived_at = case when p_archived then now() else null end, updated_at=now()
   where id=p_order and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true,'archived',p_archived);
end $$;
create or replace function public.delete_event_order(p_order uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not public.is_team() then return jsonb_build_object('ok',false,'reason','not_team'); end if;
  update public.event_orders set deleted_at=now(), archived_at=null, updated_at=now()
   where id=p_order and deleted_at is null;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  return jsonb_build_object('ok',true);
end $$;
