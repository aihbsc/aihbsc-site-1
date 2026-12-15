-- AIHB/SC auth: profiles + roles + check-in seguro
create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 email text, full_name text, avatar_url text,
 role text not null default 'member' check(role in('member','team','admin')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.profiles enable row level security;
create or replace function public.is_team() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in('team','admin')) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select to authenticated using(id=auth.uid() or public.is_team());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role=(select role from public.profiles p where p.id=auth.uid()));
drop policy if exists profiles_admin on public.profiles;
create policy profiles_admin on public.profiles for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,update on public.profiles to authenticated;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,email,full_name,avatar_url) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name'),new.raw_user_meta_data->>'avatar_url') on conflict(id) do update set email=excluded.email,full_name=coalesce(excluded.full_name,public.profiles.full_name),avatar_url=coalesce(excluded.avatar_url,public.profiles.avatar_url),updated_at=now(); return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email,raw_user_meta_data on auth.users for each row execute function public.handle_new_user();
insert into public.profiles(id,email,full_name,avatar_url) select id,email,coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name'),raw_user_meta_data->>'avatar_url' from auth.users on conflict(id) do nothing;
-- apertar equipe: só team/admin (antes qualquer autenticado)
drop policy if exists contact_select_team on public.contact_messages;
create policy contact_select_team on public.contact_messages for select to authenticated using(public.is_team());
drop policy if exists contact_update_team on public.contact_messages;
create policy contact_update_team on public.contact_messages for update to authenticated using(public.is_team()) with check(public.is_team());
drop policy if exists event_orders_team on public.event_orders;
create policy event_orders_team on public.event_orders for select to authenticated using(public.is_team());
create policy event_orders_admin_write on public.event_orders for insert to authenticated with check(public.is_admin());
create policy event_orders_admin_update on public.event_orders for update to authenticated using(public.is_admin()) with check(public.is_admin());
-- check-in atômico, trava reuso, só team/admin
create or replace function public.checkin_event_order(p_qr uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.event_orders;
begin if not public.is_team() then raise exception 'forbidden'; end if;
 update public.event_orders set checked_at=now() where qr_code=p_qr and status='pago' and checked_at is null returning * into o;
 if found then return jsonb_build_object('ok',true,'name',o.name,'ticket_id',o.ticket_id,'checked_at',o.checked_at); end if;
 select * into o from public.event_orders where qr_code=p_qr;
 if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
 if o.status<>'pago' then return jsonb_build_object('ok',false,'reason','not_paid','name',o.name,'status',o.status); end if;
 return jsonb_build_object('ok',false,'reason','already_used','name',o.name,'checked_at',o.checked_at); end $$;
revoke all on function public.checkin_event_order(uuid) from public,anon;
grant execute on function public.checkin_event_order(uuid) to authenticated;
-- webhook token opcional: coluna nada; segredo via Edge secret ASAAS_WEBHOOK_TOKEN
