// The ranked-games export (#849) against a fake database: the exact columns asked for, the filters, the paging, and
// that a seed or any private column never reaches the file even when the database sends it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHANGE_COLUMNS, MATCH_COLUMNS, exportGames, main } from "./export-games.mjs";
import { formatSideBalance, sideBalance } from "./side-balance.mjs";

const KEY = "anon-key-not-real";
const URL_ = "http://db.test/";

const matchRow = (id, extra = {}) => ({
  match_id: id,
  lio_player: "p1",
  sae_player: "p2",
  ranked: true,
  status: { kind: "over", winner: "lio" },
  // Columns the export must never keep, even when the database sends them.
  seed: "SECRET-SEED",
  seed_hash: "hash",
  secret: { hands: ["x"] },
  private: { lio: { hand: ["y"] } },
  ...extra,
});
const changeRow = (id, player) => ({ match_id: id, player, rating_before: 1500, rating_after: 1510, ranked_games: 1 });

/** A fake PostgREST: records every request and answers from `tables` with the key paging it is asked for. */
function fakeDb(tables, { failWith = null, maxRows = Infinity } = {}) {
  const requests = [];
  const fetch = async (url, init) => {
    requests.push({ url: new URL(url), init });
    if (failWith) return { ok: false, status: failWith, text: async () => '{"code":"42501","message":"SECRET BODY"}' };
    const u = new URL(url);
    const table = u.pathname.split("/").pop();
    const after = u.searchParams.get("match_id")?.replace("gt.", "");
    let rows = tables[table];
    if (table === "match" && after !== undefined) rows = rows.filter((r) => r.match_id > after);
    const or = u.searchParams.get("or");
    if (or) {
      const [, id, player] = /^\(match_id\.gt\."(.*)",and\(match_id\.eq\."\1",player\.gt\."(.*)"\)\)$/.exec(or);
      rows = rows.filter((r) => r.match_id > id || (r.match_id === id && r.player > player));
    }
    // A server's max_rows caps a reply below the limit asked for, as PostgREST does.
    const limit = Math.min(Number(u.searchParams.get("limit")), maxRows);
    return { ok: true, status: 200, json: async () => rows.slice(0, limit) };
  };
  return { fetch, requests };
}

test("selects only the report's columns, never a seed, hand, private or secret column", async () => {
  const db = fakeDb({ match: [matchRow("a")], rating_change: [changeRow("a", "p1")] });
  await exportGames(db.fetch, URL_, KEY);
  // Every request, the closing empty page included, asks for exactly its table's columns.
  const wanted = { match: MATCH_COLUMNS.join(","), rating_change: CHANGE_COLUMNS.join(",") };
  const selects = db.requests.map((r) => r.url.searchParams.get("select"));
  for (const r of db.requests) assert.equal(r.url.searchParams.get("select"), wanted[r.url.pathname.split("/").pop()]);
  assert.deepEqual([...new Set(selects)], [wanted.match, wanted.rating_change]);
  for (const select of selects) assert.doesNotMatch(select, /seed|hand|private|secret|\*/);
  assert.ok(
    db.requests.every((r) => !r.url.pathname.includes("match_secret") && !r.url.pathname.includes("match_view")),
  );
});

test("the file holds no seed or private column even when the database sends them", async () => {
  const db = fakeDb({ match: [matchRow("a")], rating_change: [changeRow("a", "p1")] });
  const data = await exportGames(db.fetch, URL_, KEY);
  const text = JSON.stringify(data);
  for (const hidden of ["seed", "seed_hash", "secret", "private", "hands", "SECRET-SEED", "ranked_games"]) {
    assert.ok(!text.includes(hidden), hidden);
  }
  assert.deepEqual(Object.keys(data.matches[0]), MATCH_COLUMNS);
  assert.deepEqual(Object.keys(data.ratingChanges[0]), CHANGE_COLUMNS);
});

test("asks only for finished ranked games", async () => {
  const db = fakeDb({ match: [], rating_change: [] });
  await exportGames(db.fetch, URL_, KEY);
  const p = db.requests[0].url.searchParams;
  assert.equal(p.get("ranked"), "is.true");
  assert.equal(p.get("status->>kind"), "eq.over");
  assert.equal(db.requests[0].url.origin + db.requests[0].url.pathname, "http://db.test/rest/v1/match");
  assert.equal(db.requests[0].init.headers.apikey, KEY);
});

test("pages past 1000 rows by key and keeps rating rows of exported games only", async () => {
  const ids = Array.from({ length: 2100 }, (_, i) => `m${String(i).padStart(5, "0")}`);
  const changes = [...ids.flatMap((id) => [changeRow(id, "p1"), changeRow(id, "p2")]), changeRow("unfinished", "p1")];
  changes.sort((a, b) => (a.match_id + a.player < b.match_id + b.player ? -1 : 1));
  const db = fakeDb({ match: ids.map((id) => matchRow(id)), rating_change: changes });
  const data = await exportGames(db.fetch, URL_, KEY);
  assert.equal(data.matches.length, 2100);
  assert.equal(new Set(data.matches.map((m) => m.match_id)).size, 2100);
  assert.equal(data.ratingChanges.length, 4200);
  assert.ok(db.requests.filter((r) => r.url.pathname.endsWith("/match")).length >= 3);
});

test("a server that caps each reply below 1000 rows still gives every game", async () => {
  const ids = Array.from({ length: 1200 }, (_, i) => `m${String(i).padStart(5, "0")}`);
  const changes = ids.map((id) => changeRow(id, "p1"));
  const db = fakeDb({ match: ids.map((id) => matchRow(id)), rating_change: changes }, { maxRows: 500 });
  const data = await exportGames(db.fetch, URL_, KEY);
  assert.equal(data.matches.length, 1200);
  assert.equal(data.ratingChanges.length, 1200);
});

test("writes a file the side-balance report reads", async () => {
  const db = fakeDb({
    match: [matchRow("a"), matchRow("b", { status: { kind: "over", winner: null } })],
    rating_change: [changeRow("a", "p1"), changeRow("a", "p2")],
  });
  let written;
  const lines = [];
  const code = await main(["out.json"], {
    env: { API_URL: URL_, ANON_KEY: KEY },
    fetch: db.fetch,
    writeFile: (file, text) => (written = { file, text }),
    out: (l) => lines.push(l),
    err: (l) => lines.push(l),
  });
  assert.equal(code, 0);
  assert.equal(written.file, "out.json");
  const stats = sideBalance(JSON.parse(written.text));
  assert.equal(stats.games, 2);
  assert.match(formatSideBalance(stats), /2 finished ranked games/);
  assert.deepEqual(lines, ["Project: db.test", "Wrote 2 finished ranked games and 2 rating rows to out.json."]);
});

test("a failed request writes no file and prints no key or reply body", async () => {
  const db = fakeDb({}, { failWith: 401 });
  let written = false;
  const lines = [];
  const code = await main(["out.json"], {
    env: { SUPABASE_URL: URL_, SUPABASE_ANON_KEY: KEY },
    fetch: db.fetch,
    writeFile: () => (written = true),
    out: (l) => lines.push(l),
    err: (l) => lines.push(l),
  });
  assert.equal(code, 1);
  assert.equal(written, false);
  const all = lines.join("\n");
  assert.match(all, /status 401, error 42501/);
  assert.ok(!all.includes(KEY) && !all.includes("SECRET BODY"));
});

test("refuses a missing key or file name without any request", async () => {
  const db = fakeDb({});
  const base = { fetch: db.fetch, writeFile: () => assert.fail(), out: () => {}, err: () => {} };
  assert.equal(await main(["out.json"], { ...base, env: {} }), 1);
  assert.equal(await main(["out.json"], { ...base, env: { SUPABASE_URL: URL_, ANON_KEY: KEY } }), 1);
  assert.equal(await main([], { ...base, env: { API_URL: URL_, ANON_KEY: KEY } }), 1);
  assert.equal(db.requests.length, 0);
});

test("sends the old public key both ways, and a new one as the apikey only", async () => {
  for (const [key, authorization] of [
    [KEY, `Bearer ${KEY}`],
    ["sb_publishable_x", undefined],
  ]) {
    const db = fakeDb({ match: [], rating_change: [] });
    await exportGames(db.fetch, URL_, key);
    assert.equal(db.requests[0].init.headers.apikey, key);
    assert.equal(db.requests[0].init.headers.Authorization, authorization);
  }
});
