-- The replay clean-up job (docs/architecture.md, Decision 5; #811 criterion 18, #862): once a day pg_cron calls the
-- expire-replays Edge Function through pg_net, which deletes from the private `replays` bucket every
-- `<matchId>.json.gz` file whose match ended more than 5 days ago (src/expireReplays.ts). The function is safe to run
-- twice, also at once (.claude/rules/server.md), and scheduling by name replaces a job of the same name, so the job
-- is never doubled when the migrations are applied again. It deletes in an Edge Function, not here: Storage keeps
-- the file itself outside Postgres, so only its API removes both.
--
-- Like the sweeps (20261026000000_sweep_jobs.sql), it posts nothing until the project_url and service_role_key Vault
-- secrets exist. No address or key is written here.

-- call_sweep as before (20261104000000_seek.sql), now also allowing the expire-replays function.
create or replace function public.call_sweep(p_function text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  if p_function is null
    or p_function not in ('sweep-deadlines', 'sweep-turn-alerts', 'matchmake', 'expire-replays') then -- NOSONAR: the job's name repeats; plain SQL has no constants
    raise exception 'call_sweep: % is not a sweep function', coalesce(p_function, 'null')
      using errcode = '22023';
  end if;
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'project_url';
  select s.decrypted_secret into v_key from vault.decrypted_secrets s where s.name = 'service_role_key';
  v_url := btrim(coalesce(v_url, ''));
  v_key := btrim(coalesce(v_key, ''));
  if v_url = '' or v_key = '' then
    return 'unconfigured';
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/' || p_function,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := '{}'::jsonb
  );
  return 'posted';
end;
$$;

revoke execute on function public.call_sweep(text) from public, anon, authenticated;
grant execute on function public.call_sweep(text) to service_role;

-- The clean-up job as pg_cron stores it, for the migration test (named without the sweep- prefix, so sweep_jobs()
-- keeps listing only the two sweeps).
create or replace function public.expire_replays_job()
returns table (jobname text, schedule text, command text)
language sql
stable
security definer
set search_path = ''
as $$
  select j.jobname::text, j.schedule::text, j.command::text
  from cron.job j
  where j.jobname = 'expire-replays';
$$;

revoke execute on function public.expire_replays_job() from public, anon, authenticated;
grant execute on function public.expire_replays_job() to service_role;

-- Every day at 03:30 UTC. Scheduling by name replaces any job of the same name.
select cron.schedule('expire-replays', '30 3 * * *', $$select public.call_sweep('expire-replays')$$);
