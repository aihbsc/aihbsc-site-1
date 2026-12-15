alter table public.events add column if not exists cover_url text;
alter table public.events add column if not exists expires_at timestamptz;
update public.events set cover_url='/capa-evento.jpg', expires_at=starts_at + interval '1 day' where slug='evento-aihbsc-20-dezembro-2026';
create or replace function public.archive_expired_events() returns void language sql security definer set search_path=public as $$
  update public.events set status='archived', updated_at=now()
  where status='published' and coalesce(expires_at, starts_at + interval '1 day') < now();
$$;
grant execute on function public.archive_expired_events() to anon, authenticated;
