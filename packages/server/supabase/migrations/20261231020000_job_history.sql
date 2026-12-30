-- pg_cron keeps a row for every run of every job and never deletes one: three jobs a minute add about 4,300 a day.
-- Once a day this clears the runs that ended more than 7 days ago (or, for one cut off before it ended, started then), which
-- leaves enough to see why a job failed.
create function public.clear_job_history()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cleared integer;
begin
  delete from cron.job_run_details d where coalesce(d.end_time, d.start_time) < pg_catalog.now() - interval '7 days';
  get diagnostics v_cleared = row_count;
  return v_cleared;
end;
$$;

revoke execute on function public.clear_job_history() from public, anon, authenticated;
grant execute on function public.clear_job_history() to service_role;

-- Every day at 04:00 UTC, after the replay clean-up. Scheduling by name replaces any job of the same name.
select cron.schedule('clear-job-history', '0 4 * * *', $$select public.clear_job_history()$$);
