-- The server's own access to every table, written out. A new hosted Supabase project no longer gives new tables in
-- `public` to any API role by itself, so without these grants the server could read and write nothing. On a database
-- that did give it, they change nothing. Players' access stays exactly as each table's own migration grants it.
-- A new table grants the server its access in its own migration (src/migrations/serviceRoleGrants.test.ts).
grant select, insert, update, delete on public.match to service_role;
grant select, insert, update, delete on public.match_secret to service_role;
grant select, insert, update, delete on public.match_view to service_role;
grant select, insert, update, delete on public.match_event to service_role;
grant select, insert, update, delete on public.match_invite to service_role;
grant select, insert, update, delete on public.notify_queue to service_role;
grant select, insert, update, delete on public.entitlement to service_role;
grant select, insert, update, delete on public.entitlement_refund to service_role;
grant select, insert, update, delete on public.entitlement_chargeback to service_role;
grant select, insert, update, delete on public.checkout_unmatched to service_role;
grant select, insert, update, delete on public.checkout_attempt to service_role;
grant select, insert, update, delete on public.gift_code to service_role;
grant select, insert, update, delete on public.gift_code_attempt to service_role;
grant select, insert, update, delete on public.rating to service_role;
grant select, insert, update, delete on public.rating_change to service_role;
grant select, insert, update, delete on public.seek to service_role;
