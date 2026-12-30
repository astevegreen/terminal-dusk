-- A buyer's last 5 online replays are kept for as long as they own the Full Game (docs/architecture.md, "The free and paid
-- limits"; owner's decision of 27 Dec 2026). The replay function and the daily clean-up ask this about replays past the
-- 5 days everyone gets: of p_match_ids, the finished games that are among the p_keep newest finished games of a player
-- in them who owns a copy now, on any platform. A voided game has no replay, so it is never kept and takes no place
-- (host isVoided). It reads no secret and changes nothing. The condition is written out twice, once for the game asked about
-- and once for the newer ones it is counted against.
create index match_finished_lio on public.match (lio_player, updated_at, match_id) where status ->> 'kind' = 'over';
create index match_finished_sae on public.match (sae_player, updated_at, match_id) where status ->> 'kind' = 'over';

create function public.kept_replays(p_match_ids text[], p_keep integer)
returns setof text
language sql
stable
security invoker
set search_path = ''
as $$
  select m.match_id from public.match m
  where m.match_id = any (p_match_ids)
    and m.status ->> 'kind' = 'over'
    and coalesce(m.status ->> 'reason', '') not in ('accountDeleted', 'rulesChanged')
    and exists (
      select 1 from (values (m.lio_player), (m.sae_player)) as seat (player)
      where exists (select 1 from public.entitlement e where e.player = seat.player)
        and (
          select count(*) from (
            select 1 from public.match n
            where (n.lio_player = seat.player or n.sae_player = seat.player)
              and n.status ->> 'kind' = 'over'
              and coalesce(n.status ->> 'reason', '') not in ('accountDeleted', 'rulesChanged')
              and (n.updated_at, n.match_id) > (m.updated_at, m.match_id)
            limit p_keep
          ) as newer
        ) < p_keep
    );
$$;

revoke execute on function public.kept_replays(text[], integer) from public, anon, authenticated;
grant execute on function public.kept_replays(text[], integer) to service_role;
