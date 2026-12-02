-- The replay archives (docs/architecture.md, Decisions 3 and 5; #811): one gzipped JSON file per finished match,
-- `<matchId>.json.gz`, written and read only by server code with the service role (submit, sweep-deadlines and the
-- replay function). A file holds the seed, setup and move log, so the bucket is private and has no Storage policy
-- for anon or authenticated: row level security on storage.objects then refuses every client list, download,
-- upload, update and delete, the match's own players included. Clients get a replay only through the replay
-- function. Replays are kept 5 days after the game ends.
insert into storage.buckets (id, name, public)
values ('replays', 'replays', false)
on conflict (id) do update set public = false;
