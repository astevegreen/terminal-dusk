-- Deleting an account (docs/architecture.md, "Accounts and purchases"; #744, owner's decision of 2 Dec 2026). The
-- delete-account Edge Function first ends the player's active matches as resignations (through `submit`), then calls
-- close_account, then removes the auth user. Finished matches stay, with the player's id nulled ("Deleted player").
-- Opponents keep their rating changes. Only the server runs this, with the service role.

-- A finished match may have no player on a side: that account was deleted. An active one always has both.
alter table public.match alter column lio_player drop not null;
alter table public.match alter column sae_player drop not null;
alter table public.match add constraint match_players_until_over check (
  (lio_player is not null and sae_player is not null) or coalesce(status ->> 'kind' = 'over', false)
);

-- A used code whose redeemer was deleted keeps `redeemed_at` and loses `redeemed_by`, so `redeemed_at` now says whether
-- a code is used. The old check (both null or neither) had no name of its own: gift_code_check is Postgres's.
alter table public.gift_code drop constraint gift_code_check;
alter table public.gift_code add constraint gift_code_redeemed check (redeemed_by is null or redeemed_at is not null);

-- redeem_gift_code as in 20261031000000_gift_code.sql, except that 'used' is decided by `redeemed_at`. Replacing the
-- function keeps who may run it; it is stated again so this file shows it.
create or replace function public.redeem_gift_code(p_hash text, p_player uuid, p_now bigint)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c public.gift_code;
  wrong integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('redeem_gift_code ' || p_player::text));

  delete from public.gift_code_attempt
  where player = p_player and attempted_at <= p_now - 3600000;

  select count(*) into wrong from public.gift_code_attempt where player = p_player;
  if wrong >= 10 then
    return 'limited';
  end if;

  select * into c from public.gift_code where code_hash = p_hash for update;

  if not found then
    insert into public.gift_code_attempt (player, attempted_at) values (p_player, p_now);
    return 'unknown';
  end if;

  if c.redeemed_by = p_player then
    return 'alreadyYours';
  end if;

  if c.redeemed_at is not null then
    insert into public.gift_code_attempt (player, attempted_at) values (p_player, p_now);
    return 'used';
  end if;

  perform 1 from public.entitlement where player = p_player and platform = c.platform;
  if found then
    return 'owned';
  end if;

  update public.gift_code set redeemed_by = p_player, redeemed_at = p_now where code_hash = p_hash;
  insert into public.entitlement (player, platform, source, created_at)
  values (p_player, c.platform, 'gift code', p_now);
  return 'redeemed';
end;
$$;

revoke execute on function public.redeem_gift_code(text, uuid, bigint) from public, anon, authenticated;
grant execute on function public.redeem_gift_code(text, uuid, bigint) to service_role;

-- Erases everything keyed to p_player, in one transaction, and answers the ids of the finished matches it took the
-- player out of (a JSON list). While the player has an active match it changes nothing and answers null. Safe to run
-- twice. It takes the locks create_seek, redeem_gift_code and claim_checkout take, so none of them runs half-way
-- through. A held chargeback buyer is cleared, so a later reversal gives nobody a copy.
create function public.close_account(p_player uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_matches jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_player::text));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('redeem_gift_code ' || p_player::text));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('claim_checkout ' || p_player::text));

  if exists (
    select 1 from public.match m
    where p_player in (m.lio_player, m.sae_player) and m.status ->> 'kind' is distinct from 'over'
  ) then
    return null;
  end if;

  with changed as (
    update public.match m
    set lio_player = nullif(m.lio_player, p_player), sae_player = nullif(m.sae_player, p_player)
    where p_player in (m.lio_player, m.sae_player)
    returning m.match_id
  )
  select coalesce(jsonb_agg(c.match_id order by c.match_id), '[]'::jsonb) into v_matches from changed c;

  delete from public.seek where player = p_player;
  delete from public.match_invite where host_id = p_player or joiner_id = p_player;
  delete from public.notify_queue where player = p_player;
  delete from public.rating where player = p_player;
  delete from public.rating_change where player = p_player;
  delete from public.entitlement where player = p_player;
  update public.entitlement_chargeback set player = null, platform = null where player = p_player;
  update public.gift_code set redeemed_by = null where redeemed_by = p_player;
  delete from public.gift_code_attempt where player = p_player;
  delete from public.checkout_attempt where player = p_player;

  return v_matches;
end;
$$;

revoke execute on function public.close_account(uuid) from public, anon, authenticated;
grant execute on function public.close_account(uuid) to service_role;
