-- How many online games a player may have at once (docs/architecture.md, "The free and paid limits"; owner's decision of
-- 27 Dec 2026): one for a free player, 20 with the Full Game. A match that is not over, an open invite (made, not
-- joined, under 7 days old) and a ranked search each count as one. The server's functions read the player's copies and
-- pass the limit; the count and the save happen here in one step, behind a lock that is the player's alone (the one
-- create_seek and close_account already take), so two requests at once cannot both take the last place. The count is
-- its own statement after the lock, so it sees what the request before it saved.
-- pair_seeks needs no check: it turns a search, which already holds a place, into a match.
create index match_unfinished_lio on public.match (lio_player) where status ->> 'kind' <> 'over';
create index match_unfinished_sae on public.match (sae_player) where status ->> 'kind' <> 'over';

create function public.online_game_count(p_player uuid, p_now bigint)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select (
    (
      select count(*) from public.match m
      where m.status ->> 'kind' <> 'over' and (m.lio_player = p_player or m.sae_player = p_player)
    )
    + (
      select count(*) from public.match_invite i
      where i.host_id = p_player and i.joiner_id is null and i.created_at > p_now - 604800000
    )
    + (select count(*) from public.seek s where s.player = p_player)
  )::integer;
$$;

revoke execute on function public.online_game_count(uuid, bigint) from public, anon, authenticated;
grant execute on function public.online_game_count(uuid, bigint) to service_role;

-- Stores a new, unused invite, or answers 'limit' when the host already has p_limit online games. A code already taken
-- (23505) and a sixth open invite (TD001, the match_invite_cap trigger) fail as an insert does.
create function public.create_invite(
  p_code text,
  p_host uuid,
  p_mode text,
  p_host_side text,
  p_deadline_rule text,
  p_deadline_days integer,
  p_created_at bigint,
  p_limit integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_host::text));

  select public.online_game_count(p_host, p_created_at) into v_count;
  if v_count >= p_limit then
    return 'limit';
  end if;

  insert into public.match_invite (code, host_id, mode, host_side, deadline_rule, deadline_days, created_at)
  values (p_code, p_host, p_mode, p_host_side, p_deadline_rule, p_deadline_days, p_created_at);
  return 'saved';
end;
$$;

revoke execute on function public.create_invite(text, uuid, text, text, text, integer, bigint, integer) from public, anon, authenticated;
grant execute on function public.create_invite(text, uuid, text, text, text, integer, bigint, integer) to service_role;

-- accept_invite as before (20261028000000_accept_invite_clock.sql), now also checking both players' limits. The defaults
-- keep a caller from before this migration working until the functions are deployed. Both players' locks are taken lower
-- first, so two players joining each other's invites cannot wait for each other for ever.
drop function public.accept_invite(text, uuid, jsonb, jsonb, jsonb, jsonb);

create function public.accept_invite(
  p_code text,
  p_joiner uuid,
  p_match jsonb,
  p_secret jsonb,
  p_views jsonb,
  p_events jsonb,
  p_joiner_limit integer default 20,
  p_host_limit integer default 20
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_unavailable constant text := 'unavailable';
  m public.match;
  v_host uuid;
  v_count integer;
begin
  select host_id into v_host from public.match_invite
  where code = p_code and joiner_id is null;

  if not found then
    return c_unavailable;
  end if;

  perform pg_advisory_xact_lock(least(hashtext(v_host::text), hashtext(p_joiner::text)));
  perform pg_advisory_xact_lock(greatest(hashtext(v_host::text), hashtext(p_joiner::text)));

  perform 1 from public.match_invite
  where code = p_code and joiner_id is null
  for update;

  if not found then
    return c_unavailable;
  end if;

  m := jsonb_populate_record(null::public.match, p_match);

  -- The invite already holds its host's place, so only their running matches count: a refund lowers the limit to one,
  -- and an invite left over from before it must not start a second game.
  select count(*) into v_count from public.match r
  where r.status ->> 'kind' <> 'over' and (r.lio_player = v_host or r.sae_player = v_host);
  if v_count >= p_host_limit then
    return c_unavailable;
  end if;

  select public.online_game_count(p_joiner, m.created_at) into v_count;
  if v_count >= p_joiner_limit then
    return 'limit';
  end if;

  insert into public.match (
    match_id, lio_player, sae_player, ruleset, seed_hash, seed, seq, status, created_at, updated_at, clock,
    next_deadline
  )
  values (
    m.match_id, m.lio_player, m.sae_player, m.ruleset, m.seed_hash, m.seed, m.seq, m.status, m.created_at,
    m.updated_at, m.clock, m.next_deadline
  );

  insert into public.match_secret (match_id, secret)
  values (m.match_id, p_secret);

  insert into public.match_view (match_id, viewer, seq, frame)
  select m.match_id, v.viewer, v.seq, v.frame
  from jsonb_populate_recordset(null::public.match_view, p_views) as v;

  insert into public.match_event (match_id, seq, viewer, events)
  select m.match_id, e.seq, e.viewer, e.events
  from jsonb_populate_recordset(null::public.match_event, p_events) as e;

  update public.match_invite
  set joiner_id = p_joiner, match_id = m.match_id
  where code = p_code and joiner_id is null;

  return 'accepted';
end;
$$;

revoke execute on function public.accept_invite(text, uuid, jsonb, jsonb, jsonb, jsonb, integer, integer) from public, anon, authenticated;
grant execute on function public.accept_invite(text, uuid, jsonb, jsonb, jsonb, jsonb, integer, integer) to service_role;

-- create_seek as before (20261107000000_seek_platform.sql), now also answering 'onlineLimit' when the player's online
-- games of every kind reach p_online_limit. The limit of ranked games is checked first.
drop function public.create_seek(uuid, uuid, integer, text, text, bigint, integer, text);

create function public.create_seek(
  p_id uuid,
  p_player uuid,
  p_rating integer,
  p_preset text,
  p_side text,
  p_created_at bigint,
  p_limit integer,
  p_platform text,
  p_online_limit integer default 20
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_player::text));

  select
    (select count(*) from public.seek s where s.player = p_player)
    + (
      select count(*) from public.match m
      where m.ranked
        and m.status ->> 'kind' <> 'over'
        and p_player in (m.lio_player, m.sae_player)
    )
  into v_count;

  if v_count >= p_limit then
    return 'limit';
  end if;

  select public.online_game_count(p_player, p_created_at) into v_count;
  if v_count >= p_online_limit then
    return 'onlineLimit';
  end if;

  insert into public.seek (id, player, rating, preset, side, created_at, platform)
  values (p_id, p_player, p_rating, p_preset, p_side, p_created_at, p_platform);
  return 'saved';
end;
$$;

revoke execute on function public.create_seek(uuid, uuid, integer, text, text, bigint, integer, text, integer) from public, anon, authenticated;
grant execute on function public.create_seek(uuid, uuid, integer, text, text, bigint, integer, text, integer) to service_role;
