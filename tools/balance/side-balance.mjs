// The side-balance report (#689): from finished ranked games, how often each side (LIO, SAE) won, lost and drew,
// and how the rating moved for the player on each side. It reads results only: from every `match` row the ids, the
// ranked flag and the result (`status`), from every `rating_change` row the two ratings. Any other column (a seed, say)
// is never read and never printed. The input is a JSON file of rows, or rows a store already gave; it never talks to
// the live database.
//
// node tools/balance/side-balance.mjs <file.json> [--enough <games>] [--json]
// The file is { "matches": [match rows], "ratingChanges": [rating_change rows] }; see tools/balance/README.md.
import { readFileSync } from "node:fs";

export const SIDES = ["lio", "sae"];
const LABEL = { lio: "LIO", sae: "SAE" };
const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;
const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

const isFinishedRanked = (match) => isRecord(match) && match.ranked === true && match.status?.kind === "over";

/** Adds one finished game to `tally`, the numbers of the side whose player is `player`. */
function addGame(tally, side, match, byGame) {
  const { winner } = match.status;
  if (winner === null || winner === undefined) tally.draws += 1;
  else if (winner === side) tally.wins += 1;
  else tally.losses += 1;
  const change = byGame.get(`${match.match_id}/${match[side + "_player"]}`);
  if (change === undefined) return;
  tally.rated += 1;
  tally.ratingSum += change.rating_after - change.rating_before;
}

/**
 * The numbers for `input` ({ matches, ratingChanges }). Only a ranked match whose status is `over` counts as a game;
 * the rest are counted under `skipped`. A game with no rating rows still counts in the results, not in the ratings.
 */
export function sideBalance(input) {
  const matches = Array.isArray(input?.matches) ? input.matches : [];
  const changes = Array.isArray(input?.ratingChanges) ? input.ratingChanges : [];
  const byGame = new Map(changes.map((c) => [`${c.match_id}/${c.player}`, c]));
  const sides = Object.fromEntries(SIDES.map((s) => [s, { wins: 0, losses: 0, draws: 0, rated: 0, ratingSum: 0 }]));
  const seen = new Set();
  const games = matches.filter((m) => isFinishedRanked(m) && !seen.has(m.match_id) && seen.add(m.match_id));
  for (const match of games) for (const side of SIDES) addGame(sides[side], side, match, byGame);
  const count = games.length;
  const result = { games: count, skipped: matches.length - count, sides: {} };
  for (const side of SIDES) {
    const t = sides[side];
    result.sides[side] = {
      wins: t.wins,
      losses: t.losses,
      draws: t.draws,
      winShare: count === 0 ? null : round(t.wins / count, 3),
      ratedGames: t.rated,
      averageRatingChange: t.rated === 0 ? null : round(t.ratingSum / t.rated, 2),
    };
  }
  // The 95% margin of error of a win share near one half (the widest case), in percentage points.
  result.marginOfError = count === 0 ? null : round(196 * Math.sqrt(0.25 / count), 1);
  return result;
}

function signed(n) {
  if (n === null) return "-";
  return n > 0 ? "+" + n : String(n);
}
const share = (n) => (n === null ? "-" : n.toFixed(3));

/**
 * One plain-English line about the sample. The report prints the number and, when the owner gave a threshold
 * (`enough`), compares it; it never decides on its own what is enough.
 */
export function sampleLine(stats, enough = null) {
  const { games, marginOfError } = stats;
  if (games === 0) return "Sample: 0 finished ranked games, so there is nothing to say about the sides yet.";
  const noun = games === 1 ? "game" : "games";
  const base =
    `Sample: ${games} finished ranked ${noun}. With this many, a side's win share is only known to within about ` +
    `${marginOfError} percentage points either way (95% margin of error).`;
  if (enough === null) return `${base} No threshold for "enough games" has been set (the owner decides it).`;
  if (games >= enough)
    return `${base} That is ${games} of the ${enough} games the owner set: the threshold is reached.`;
  return `${base} That is ${games} of the ${enough} games the owner set: ${enough - games} more are needed.`;
}

/** The text report for `stats` (from sideBalance). */
export function formatSideBalance(stats, enough = null) {
  const rows = [
    ["side", "wins", "losses", "draws", "win share", "rating change (average)", "rated games"],
    ...SIDES.map((s) => {
      const r = stats.sides[s];
      return [LABEL[s], r.wins, r.losses, r.draws, share(r.winShare), signed(r.averageRatingChange), r.ratedGames];
    }),
  ];
  const widths = rows[0].map((_, c) => Math.max(...rows.map((r) => String(r[c]).length)));
  const table = rows.map((r) =>
    r
      .map((cell, c) => String(cell).padEnd(widths[c] ?? 0))
      .join("  ")
      .trimEnd(),
  );
  const skipped = stats.skipped === 0 ? "" : ` (${stats.skipped} rows skipped: not ranked, not finished or repeated)`;
  return [
    `Side balance: ${stats.games} finished ranked games${skipped}`,
    "",
    ...table,
    "",
    "Win share is wins out of all finished games (draws count as games). Rating change is the average move of the",
    "player on that side, from their rating before the game to after it (one rating covers both sides).",
    "",
    sampleLine(stats, enough),
    "",
  ].join("\n");
}

export const USAGE =
  "Usage: node tools/balance/side-balance.mjs <file.json> [--enough <positive whole number>] [--json]";

/** The file's rows, or an Error saying what is wrong with it. */
export function readRows(path) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    throw new Error(`Cannot read ${path} as JSON: ${err.message}\n${USAGE}`, { cause: err });
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.matches)) {
    throw new Error(`${path} must be an object with a "matches" list (and a "ratingChanges" list).\n${USAGE}`);
  }
  return { matches: parsed.matches, ratingChanges: Array.isArray(parsed.ratingChanges) ? parsed.ratingChanges : [] };
}

/** Parses the command line into { file, enough, json }; throws with the usage line on a mistake. */
export function parseArgs(argv) {
  const out = { file: null, enough: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (a === "--enough") {
      const n = argv[++i];
      if (!/^[1-9]\d*$/.test(n ?? "")) throw new Error(`--enough needs a positive whole number.\n${USAGE}`);
      out.enough = Number(n);
    } else if (a.startsWith("--") || out.file !== null) throw new Error(`Unexpected argument ${a}.\n${USAGE}`);
    else out.file = a;
  }
  if (out.file === null) throw new Error(`Name the file of finished games.\n${USAGE}`);
  return out;
}

if (import.meta.main) {
  try {
    const { file, enough, json } = parseArgs(process.argv.slice(2));
    const stats = sideBalance(readRows(file));
    process.stdout.write(
      json ? `${JSON.stringify({ ...stats, enough }, null, 2)}\n` : formatSideBalance(stats, enough),
    );
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
}
