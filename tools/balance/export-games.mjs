#!/usr/bin/env node
// Writes the side-balance report's input file (#849) from the database: the finished ranked games, with only the
// columns the report reads. From `match`: match_id, lio_player, sae_player, ranked, status. From `rating_change`:
// match_id, player, rating_before, rating_after. It never selects a seed, a hand or any private or secret column:
// the `select=` lists below are explicit, and every row is cut down to those keys again before it is written.
//
//   node tools/balance/export-games.mjs <out.json>
//   node tools/balance/side-balance.mjs <out.json>
//
// It reads SUPABASE_URL and SUPABASE_ANON_KEY from the environment (or API_URL and ANON_KEY, the names
// `supabase status -o env` prints). Both tables are readable by anyone, so the public key is enough and no service
// key is needed. The key is never printed, and neither is a reply body: only counts and the file path.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const USAGE = "Usage: node tools/balance/export-games.mjs <out.json>";
export const MATCH_COLUMNS = ["match_id", "lio_player", "sae_player", "ranked", "status"];
export const CHANGE_COLUMNS = ["match_id", "player", "rating_before", "rating_after"];
const PAGE = 1000;

const pick = (row, columns) => Object.fromEntries(columns.map((c) => [c, row[c]]));
const ESCAPED_BACKSLASH = String.raw`\\`;
const ESCAPED_QUOTE = String.raw`\"`;
const quoted = (value) => `"${String(value).replaceAll("\\", ESCAPED_BACKSLASH).replaceAll('"', ESCAPED_QUOTE)}"`;

function withoutTrailingSlashes(url) {
  let end = url.length;
  while (end > 0 && url[end - 1] === "/") end--;
  return url.slice(0, end);
}

/** Thrown for any failed request; the message holds the status and PostgREST error code, nothing more. */
class ExportError extends Error {}

async function errorCode(response) {
  try {
    const { code } = JSON.parse(await response.text());
    return typeof code === "string" && /^[\w.-]{1,16}$/.test(code) ? `, error ${code}` : "";
  } catch {
    return "";
  }
}

/** One page of rows from `table`, as parsed JSON. */
async function getPage(fetch, base, key, table, params) {
  let response;
  try {
    response = await fetch(`${base}/rest/v1/${table}?${params}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
  } catch {
    throw new ExportError(`the database did not answer (${table})`);
  }
  if (!response.ok) throw new ExportError(`${table}: status ${response.status}${await errorCode(response)}`);
  try {
    const rows = await response.json();
    if (Array.isArray(rows)) return rows;
  } catch {
    // falls through to the error below
  }
  throw new ExportError(`${table}: the reply was not a list of rows`);
}

/** Every row of a query, a page at a time by primary key (not by offset: games finish while it runs). */
async function getAll(fetch, base, key, table, { select, filters, order, after }) {
  const rows = [];
  let last = null;
  for (;;) {
    const params = new URLSearchParams({ select: select.join(",") });
    for (const [name, value] of filters) params.append(name, value);
    params.append("order", order);
    params.append("limit", String(PAGE));
    if (last !== null) for (const [name, value] of after(last)) params.append(name, value);
    const page = await getPage(fetch, base, key, table, params.toString());
    // Ends only on an empty page: a server's max_rows can cap a full page below PAGE.
    if (page.length === 0) return rows;
    rows.push(...page);
    last = page.at(-1);
  }
}

/** The export's two lists, fetched through `fetch`. */
export async function exportGames(fetch, url, key) {
  const base = withoutTrailingSlashes(url);
  const matchRows = await getAll(fetch, base, key, "match", {
    select: MATCH_COLUMNS,
    filters: [
      ["ranked", "is.true"],
      ["status->>kind", "eq.over"],
    ],
    order: "match_id.asc",
    after: (last) => [["match_id", `gt.${last.match_id}`]],
  });
  const matches = matchRows.map((row) => pick(row, MATCH_COLUMNS));
  const exported = new Set(matches.map((m) => m.match_id));
  const changeRows = await getAll(fetch, base, key, "rating_change", {
    select: CHANGE_COLUMNS,
    filters: [],
    order: "match_id.asc,player.asc",
    after: (last) => [
      [
        "or",
        `(match_id.gt.${quoted(last.match_id)},and(match_id.eq.${quoted(last.match_id)},player.gt.${quoted(last.player)}))`,
      ],
    ],
  });
  const ratingChanges = changeRows.filter((r) => exported.has(r.match_id)).map((row) => pick(row, CHANGE_COLUMNS));
  return { matches, ratingChanges };
}

/** Runs the command. Returns the exit code. Everything outside the process is passed in. */
export async function main(argv, { env, fetch, writeFile, out, err }) {
  if (argv.length !== 1 || argv[0].startsWith("--")) {
    err(USAGE);
    return 1;
  }
  const url = env.SUPABASE_URL ?? env.API_URL;
  const key = env.SUPABASE_ANON_KEY ?? env.ANON_KEY;
  if (!url || !key) {
    err("Set SUPABASE_URL and SUPABASE_ANON_KEY (the public key; no service key is needed).");
    return 1;
  }
  let data;
  try {
    data = await exportGames(fetch, url, key);
  } catch (error) {
    if (!(error instanceof ExportError)) throw error;
    err(`The export failed (${error.message}). No file was written.`);
    return 1;
  }
  writeFile(argv[0], `${JSON.stringify(data, null, 2)}\n`);
  out(`Wrote ${data.matches.length} finished ranked games and ${data.ratingChanges.length} rating rows to ${argv[0]}.`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2), {
    env: process.env,
    fetch: globalThis.fetch,
    writeFile: (file, text) => writeFileSync(file, text),
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
}
