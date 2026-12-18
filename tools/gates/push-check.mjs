// The fast checks tools/git-hooks/pre-push runs on what a branch changed, in parallel. The whole of `pnpm verify`
// takes about a quarter of an hour on the owner's PC, past what a push may wait, so CI runs that on the pull request.
// The stages and the packages they cover come from gate.mjs; lint, unit and tool tests narrow to the changed files:
// - type check of the changed packages and their dependants, the boundary, skipped-test and content checks;
// - ESLint on the changed code;
// - Vitest's `related` run in each changed package: the tests that import a changed file (dependants' tests: CI);
// - node --test on the changed tool tests, the test beside each changed tool script, and the tests that read a
//   changed settings, agent, skill, workflow or git hook file.
// Usage: git diff --no-renames --name-only -z <base> <pushed> | node tools/gates/push-check.mjs (from the root); a push
// of several branches sends each one's diff, and a file in several is checked once.
// The checks read the working tree, which is the pushed commit in the usual push of the checked-out branch.
// The Vitest runs go one at a time (each starts a worker per core; several at once timed tests out on a busy PC), beside
// the other checks. A long file list is split into runs of at most MAX_CHARS characters of file names, well inside
// Windows' 32,767-character command line.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { selectStages } from "./gate.mjs";

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs)$/i;
const AS_GATE = new Set(["type check", "boundary check", "skipped tests", "content check"]);
// Tool tests that read files which are not tool scripts.
const READERS = [
  [/^\.claude\//, "tools/hooks/settings.test.mjs"],
  [/^\.github\/workflows\//, "tools/gates/workflows.test.mjs"],
  [/^tools\/git-hooks\/(pre-commit|pre-push|post-checkout|post-merge)$/, (m) => `tools/git-hooks/${m[1]}.test.mjs`],
];

const MAX_CHARS = 8000;

const byName = (a, b) => a.localeCompare(b);

// The changed files git's -z output names, each once.
export const changedFiles = (text) => [...new Set(text.split("\0").filter(Boolean))];

// `files` in runs whose names add up to at most maxChars characters (with a space each); a longer name runs alone.
function chunks(files, maxChars) {
  const out = [];
  let size = Infinity;
  for (const file of files) {
    if (size + file.length + 1 > maxChars) {
      out.push([]);
      size = 0;
    }
    out.at(-1).push(file);
    size += file.length + 1;
  }
  return out;
}

// One check per run of files, named "<name> (k of n)" when there are several.
const split = (name, files, maxChars, make) => {
  const runs = chunks(files, maxChars);
  return runs.map((run, i) => ({ name: runs.length > 1 ? `${name} (${i + 1} of ${runs.length})` : name, ...make(run) }));
};

function toolTests(files, exists) {
  const tests = new Set();
  for (const file of files) {
    if (file.startsWith("tools/") && file.endsWith(".mjs")) tests.add(file.replace(/(\.test)?\.mjs$/, ".test.mjs"));
    for (const [pattern, test] of READERS) {
      const m = pattern.exec(file);
      if (m) tests.add(typeof test === "string" ? test : test(m));
    }
  }
  return [...tests].filter((test) => exists(test)).sort(byName);
}

// One `vitest related` run per package with changed code (more for a long list), from that package's folder.
function unitTests(root, code, maxChars) {
  const perPackage = Map.groupBy(code.filter((f) => /^packages\/[^/]+\//.test(f)), (f) => f.split("/").slice(0, 2).join("/"));
  return [...perPackage].flatMap(([dir, changed]) =>
    split(`unit tests: ${dir}`, changed.map((f) => f.slice(dir.length + 1)), maxChars, (run) => ({
      cwd: dir,
      args: [path.join(root, "node_modules/vitest/vitest.mjs"), "related", "--run", "--passWithNoTests", ...run],
    })),
  );
}

// What to run for these changed files (from the root, forward slashes; deleted ones included). Each check is
// { name, command } for the shell, or { name, args, cwd? } for node.
export function planChecks(root, files, { maxChars = MAX_CHARS } = {}) {
  if (!files.length) return [];
  const exists = (f) => existsSync(path.join(root, f));
  const checks = selectStages(root, files)
    .filter(([name, command]) => command && AS_GATE.has(name))
    .map(([name, command]) => ({ name, command }));
  const code = files.filter((f) => CODE.test(f) && exists(f));
  if (code.length) {
    const eslint = ["node_modules/eslint/bin/eslint.js", "--no-warn-ignored", "--format", "tools/eslint-formatter.mjs"];
    checks.push(...split("lint", code, maxChars, (run) => ({ args: [...eslint, ...run] })));
  }
  checks.push(...unitTests(root, code, maxChars));
  const tools = toolTests(files, exists);
  checks.push(...split("tool tests", tools, maxChars, (run) => ({ args: ["--test", ...run] })));
  return checks;
}

// Runs every check: the Vitest runs one after another, beside the rest at once. Results in the plan's order.
export async function runChecks(checks, run) {
  const isUnit = (c) => c.name.startsWith("unit tests");
  const done = new Map();
  const units = (async () => {
    for (const c of checks.filter(isUnit)) done.set(c, await run(c));
  })();
  await Promise.all([units, ...checks.filter((c) => !isUnit(c)).map(async (c) => done.set(c, await run(c)))]);
  return checks.map((c) => done.get(c));
}

function runCheck(root, { name, command, args, cwd = "." }) {
  const options = { cwd: path.join(root, cwd), windowsHide: true, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" } };
  return new Promise((resolve) => {
    const child = command ? spawn(command, { ...options, shell: true }) : spawn(process.execPath, args, options);
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (err) => resolve({ name, ok: false, out: err.message }));
    child.on("close", (code) => resolve({ name, ok: code === 0, out }));
  });
}

if (import.meta.main) {
  const root = process.cwd();
  const started = Date.now();
  const files = changedFiles(readFileSync(0, "utf8"));
  const results = await runChecks(planChecks(root, files), (check) => runCheck(root, check));
  const failed = results.filter((r) => !r.ok);
  for (const r of failed) {
    const last = r.out.trim().split(/\r?\n/).slice(-40).join("\n");
    process.stderr.write(`\n--- ${r.name} failed ---\n${last}\n`);
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  process.stderr.write(
    `pre-push: ${results.length} check(s) on ${files.length} changed file(s), ${failed.length} failed, ${seconds} s. CI runs the whole of pnpm verify.\n`,
  );
  process.exitCode = failed.length ? 1 : 0;
}
