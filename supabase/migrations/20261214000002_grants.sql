-- AIHB/SC — grants Data API (projetos novos não expõem tabelas automaticamente)
grant insert on public.contact_messages to anon, authenticated;
grant select, update on public.contact_messages to authenticated;
grant select on public.event_tickets to anon, authenticated;
grant select, insert, update, delete on public.event_orders to authenticated;
