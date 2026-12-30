-- The timed jobs prove who they are with a secret of their own (docs/architecture.md, Decision 5, "Scheduled jobs"),
-- not with the project's database key: a newer hosted project's key is not a sign-in token, and a job that only starts
-- a sweep needs no key to the database. The same random value is set twice by hand: as the Vault secret `sweep_secret`
-- here, and as the function secret SWEEP_SECRET, which the functions compare it with (src/sweepEdge.ts).
-- No address or secret is written here. The old `service_role_key` Vault secret is no longer read.

-- call_sweep as before (20261203000000_expire_replays.sql), now sending the sweep secret in its own header.
create or replace function public.call_sweep(p_function text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if p_function is null
    or p_function not in ('sweep-deadlines', 'sweep-turn-alerts', 'matchmake', 'expire-replays') then -- NOSONAR: the job's name repeats; plain SQL has no constants
    raise exception 'call_sweep: % is not a sweep function', coalesce(p_function, 'null')
      using errcode = '22023';
  end if;
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'project_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'sweep_secret';
  v_url := btrim(coalesce(v_url, ''));
  v_secret := btrim(coalesce(v_secret, ''));
  if v_url = '' or v_secret = '' then
    return 'unconfigured';
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/' || p_function,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sweep-secret', v_secret),
    body := '{}'::jsonb
  );
  return 'posted';
end;
$$;

revoke execute on function public.call_sweep(text) from public, anon, authenticated;
grant execute on function public.call_sweep(text) to service_role;
