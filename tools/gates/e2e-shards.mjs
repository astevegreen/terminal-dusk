// Which e2e test files each CI shard runs. Playwright's own --shard splits by test count, so one shard drew the slow
// files and decided every CI round (10-12 min against 8). This splits by measured time instead: each file weighs its
// seconds in e2e-durations.json (both projects together, from CI's list reporter), heaviest first onto the lightest
// shard. A file with no measured time weighs the average, so a new test file always runs; re-record after big changes.
//   node tools/gates/e2e-shards.mjs --shard 2/5          prints shard 2's files, one per line, for `playwright test`
//   node tools/gates/e2e-shards.mjs --record <dir>...    rewrites e2e-durations.json; each <dir> holds one CI run's
//                                                        e2e job logs (gh api repos/<repo>/actions/jobs/<id>/logs)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const APP = path.join(ROOT, "packages", "app");
const DURATIONS = path.join(import.meta.dirname, "e2e-durations.json");

const byName = (a, b) => a.localeCompare(b);

/** Every e2e test file under `dir` (packages/app/e2e), as "e2e/<path>" with forward slashes, sorted. */
export function e2eFiles(dir = path.join(APP, "e2e")) {
  return readdirSync(dir, { recursive: true })
    .map((f) => String(f).replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".e2e.ts"))
    .map((f) => `e2e/${f}`)
    .sort(byName);
}

/** Each file's weight: its measured seconds, or the average of the measured ones when it has none. */
export function weights(files, durations) {
  const key = (f) => f.replace(/^e2e\//, "");
  const known = files.map((f) => durations[key(f)]).filter((s) => Number.isFinite(s));
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 60;
  return new Map(files.map((f) => [f, Number.isFinite(durations[key(f)]) ? durations[key(f)] : average]));
}

/** `files` in `count` shards of near-equal time: heaviest first, each onto the lightest shard (lowest number on ties). */
export function shardFiles(files, durations, count) {
  if (!Number.isInteger(count) || count < 1) throw new Error(`shard count ${count} is not a whole number from 1`);
  const weight = weights(files, durations);
  const order = files.toSorted((a, b) => weight.get(b) - weight.get(a) || byName(a, b));
  const shards = Array.from({ length: count }, () => ({ files: [], seconds: 0 }));
  for (const file of order) {
    const lightest = shards.reduce((min, s) => (s.seconds < min.seconds ? s : min), shards[0]);
    lightest.files.push(file);
    lightest.seconds += weight.get(file);
  }
  return shards.map((s) => ({ files: s.files.toSorted(byName), seconds: Math.round(s.seconds) }));
}

/** Seconds per test file in one Playwright list-reporter log: "✓ 12 [project] › e2e/a.e2e.ts:3:5 › name (1.2s)". */
export function parseLog(text) {
  const out = {};
  // GitHub's job logs keep the reporter's colour codes.
  const plain = text.replace(new RegExp(String.raw`${String.fromCodePoint(27)}\[[0-9;]*m`, "g"), "");
  for (const m of plain.matchAll(/› e2e\/(\S+?\.e2e\.ts):\d+:\d+ › .* \((\d+(?:\.\d+)?)(ms|s|m)\)\r?$/gm)) {
    const seconds = Number(m[2]) * { ms: 0.001, s: 1, m: 60 }[m[3]];
    out[m[1]] = (out[m[1]] ?? 0) + seconds;
  }
  return out;
}

/** Each file's median, over runs (each run's shard logs summed), in whole seconds; keys sorted. */
export function medianDurations(runs) {
  const per = {};
  for (const run of runs) {
    for (const [file, s] of Object.entries(run)) {
      per[file] ??= [];
      per[file].push(s);
    }
  }
  const median = (v) => {
    const s = [...v].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };
  return Object.fromEntries(
    Object.keys(per)
      .sort(byName)
      .map((f) => [f, Math.round(median(per[f]))]),
  );
}

function sumRun(dir) {
  const run = {};
  for (const file of readdirSync(dir)) {
    for (const [f, s] of Object.entries(parseLog(readFileSync(path.join(dir, file), "utf8")))) run[f] = (run[f] ?? 0) + s;
  }
  return run;
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  if (argv[0] === "--record") {
    const durations = medianDurations(argv.slice(1).map(sumRun));
    writeFileSync(DURATIONS, `${JSON.stringify(durations, null, 2)}\n`);
    process.stdout.write(`Recorded ${Object.keys(durations).length} files.\n`);
  } else {
    const at = argv.indexOf("--shard");
    const m = at < 0 ? null : /^(\d+)\/(\d+)$/.exec(argv[at + 1] ?? "");
    const [current, count] = m ? [Number(m[1]), Number(m[2])] : [0, 0];
    if (!m || current < 1 || current > count) {
      process.stderr.write("usage: e2e-shards.mjs --shard <n>/<count>\n");
      process.exit(2);
    }
    const shard = shardFiles(e2eFiles(), JSON.parse(readFileSync(DURATIONS, "utf8")), count)[current - 1];
    // An empty list would make `playwright test` run every file, so a shard with nothing to run is an error.
    if (!shard.files.length) {
      process.stderr.write(`Shard ${current} of ${count} has no test files: use fewer shards.\n`);
      process.exit(1);
    }
    process.stderr.write(`Shard ${current} of ${count}: ${shard.files.length} files, about ${shard.seconds} test-seconds.\n`);
    process.stdout.write(`${shard.files.join("\n")}\n`);
  }
}
