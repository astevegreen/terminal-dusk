-- Invite limits (#1189; owner's decision of 13 Dec 2026). An invite can be joined for 7 days after it is made, and a
-- host has at most 5 open invites (made, not joined, not yet 7 days old). The 7 days are enforced by the invite
-- functions, which hold the clock (packages/server/src/inviteStore.ts, `isLive`). The count is enforced here, so two
-- requests at once cannot both take the last place: the insert waits for a lock that is the host's alone, and counts
-- after it. Times are whole-number milliseconds, as in created_at. Only the server inserts invites (service role).
create index match_invite_open_by_host on public.match_invite (host_id, created_at) where joiner_id is null;

create function public.match_invite_cap()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  open_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('match_invite_cap ' || new.host_id::text));
  select count(*) into open_count
  from public.match_invite
  where host_id = new.host_id
    and joiner_id is null
    and created_at > new.created_at - 604800000;
  if open_count >= 5 then
    -- A state of our own: the store reads it as "full" and nothing else.
    raise exception 'invite limit' using errcode = 'TD001';
  end if;
  return new;
end;
$$;

create trigger match_invite_cap before insert on public.match_invite
  for each row execute function public.match_invite_cap();

-- Only the table's own insert runs it; nobody calls it by name.
revoke all on function public.match_invite_cap() from public, anon, authenticated;
