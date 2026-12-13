// `node tools/bench/hard.mjs [--games <n>] [--views <n>] [--repeat <n>] [--seed <base>] [--json]`: times the Hard
// AI's search (#1202). Plays n seeded Medium-against-Medium games on the six-region map through the match host
// (tools/balance/play.mjs), keeps the views where a side chooses a card to play, and picks `views` of them spread
// evenly over the games. Each picked view is answered by a fresh Hard player seeded with the view's number and no
// clock, so the search is its full count (HARD_WEIGHTS) and the same on every run; it is timed `repeat` times and its
// median kept. Prints the mean and 95th percentile of those medians, and a fingerprint of Hard's answers, which must
// stay the same when only the speed changes. Like the balance tools it only sees what the host hands out (rule 2).
import { createHash } from "node:crypto";
import { createHardPlayer, createMediumPlayer } from "@terminal-dusk/ai";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { scenarioConfig } from "../balance/config.mjs";
import { playBalanceGame } from "../balance/play.mjs";

export const USAGE =
  "Usage: node tools/bench/hard.mjs [--games <positive whole number>] [--views <positive whole number>] " +
  "[--repeat <positive whole number>] [--seed <base>] [--json]";
const DEFAULTS = { games: 2, views: 24, repeat: 3, seed: "bench", json: false };
const COUNTS = new Set(["--games", "--views", "--repeat"]);
const WHOLE = /^[1-9]\d*$/;
/** Untimed answers before the timing starts, so the first timed view does not pay for the JIT's warm-up. */
const WARM_UP = 3;
/** The decisions whose answers play a card: the ones Hard searches. */
const CARD_CHOICES = new Set(["chooseCard", "playCardAs", "extraPlay"]);
const refuse = (message) => new Error(`${message}\n${USAGE}`);

/** The options from the command line; throws a message with the usage line when they are wrong. */
export function parseArgs(argv) {
  const options = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg !== "--seed" && !COUNTS.has(arg)) throw refuse(`Unknown argument "${arg}".`);
    const value = argv[++i];
    if (value === undefined) throw refuse(`${arg} needs a value.`);
    if (arg === "--seed") options.seed = value;
    else if (WHOLE.test(value)) options[arg.slice(2)] = Number(value);
    else throw refuse(`${arg} must be a positive whole number, not "${value}".`);
  }
  return options;
}

/** True when `view` waits on `side` to choose a card to play. */
export const choosesCard = (view, side) =>
  view.public.pending.some((decision) => decision.side === side && CARD_CHOICES.has(decision.kind));

/** `count` items of `items` spread evenly from the first, in order; all of them when there are not more. */
export function spread(items, count) {
  if (items.length <= count) return [...items];
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]);
}

/** The median of `numbers` (not empty): the middle one, or the mean of the middle two. */
export function median(numbers) {
  const sorted = numbers.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The mean and the 95th percentile (nearest rank) of `numbers` (not empty), in their units, to 0.1. */
export function summary(numbers) {
  const sorted = numbers.toSorted((a, b) => a - b);
  const mean = sorted.reduce((sum, n) => sum + n, 0) / sorted.length;
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
  return { mean: Math.round(mean * 10) / 10, p95: Math.round(p95 * 10) / 10 };
}

/** The card-choice views of `games` seeded Medium games, each { side, view }, in play order. */
export function collectViews(games, seed) {
  const found = [];
  const recording = (ruleset, side, playerSeed) => {
    const medium = createMediumPlayer(ruleset, side, playerSeed);
    return (view) => {
      if (choosesCard(view, side)) found.push({ side, view: structuredClone(view) });
      return medium(view);
    };
  };
  for (let i = 0; i < games; i++) playBalanceGame(seed, i, scenarioConfig("six-region"), { createPlayer: recording });
  return found;
}

/** Hard's answer to view `i` of `picked`, from a fresh player seeded with `i`, and how long it took in ms. */
function timeAnswer(picked, i) {
  const { side, view } = picked[i];
  const player = createHardPlayer(firstDeckRuleset, side, i);
  const start = performance.now();
  const answer = player(view);
  return { answer, ms: performance.now() - start };
}

/** Runs the bench: the views timed, the summary of their medians, and the answers' fingerprint. */
export function runBench({ games, views, repeat, seed }) {
  const picked = spread(collectViews(games, seed), views);
  for (let i = 0; i < Math.min(WARM_UP, picked.length); i++) timeAnswer(picked, i);
  const medians = [];
  const answers = [];
  for (let i = 0; i < picked.length; i++) {
    const runs = Array.from({ length: repeat }, () => timeAnswer(picked, i));
    medians.push(median(runs.map((run) => run.ms)));
    answers.push(runs[0].answer);
  }
  const fingerprint = createHash("sha256").update(JSON.stringify(answers)).digest("hex").slice(0, 12);
  return { views: picked.length, repeat, ...summary(medians), fingerprint };
}

/** The report's text. */
export const formatBench = (result) =>
  `Hard's search over ${result.views} views (median of ${result.repeat} runs each): ` +
  `mean ${result.mean} ms, p95 ${result.p95} ms. Answers fingerprint: ${result.fingerprint}.\n`;

if (import.meta.main) {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
  const result = runBench(options);
  process.stdout.write(options.json ? `${JSON.stringify(result, null, 2)}\n` : formatBench(result));
}
