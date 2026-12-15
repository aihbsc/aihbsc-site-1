insert into storage.buckets (id,name,public) values ('event-covers','event-covers',true) on conflict (id) do update set public=true;
drop policy if exists "covers public read" on storage.objects;
create policy "covers public read" on storage.objects for select using (bucket_id='event-covers');
drop policy if exists "covers team upload" on storage.objects;
create policy "covers team upload" on storage.objects for insert to authenticated with check (bucket_id='event-covers' and public.is_team());
drop policy if exists "covers team update" on storage.objects;
create policy "covers team update" on storage.objects for update to authenticated using (bucket_id='event-covers' and public.is_team());
create or replace function public.set_user_role(p_user uuid, p_role text) returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if not exists (select 1 from public.profiles where id=auth.uid() and role='admin') then return jsonb_build_object('ok',false,'reason','not_admin'); end if;
  if p_role not in ('admin','team','member') then return jsonb_build_object('ok',false,'reason','bad_role'); end if;
  update public.profiles set role=p_role where id=p_user;
  return jsonb_build_object('ok',true,'role',p_role);
end $$;
grant execute on function public.set_user_role(uuid,text) to authenticated;
