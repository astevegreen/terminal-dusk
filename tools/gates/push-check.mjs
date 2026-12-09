// The fast checks tools/git-hooks/pre-push runs on what a branch changed, in parallel. The whole of `pnpm verify`
// takes about a quarter of an hour on the owner's PC, past what a push may wait, so CI runs that on the pull request.
// The stages and the packages they cover come from gate.mjs; lint, unit and tool tests narrow to the changed files:
// - type check of the changed packages and their dependants, the boundary, skipped-test and content checks;
// - ESLint on the changed code;
// - Vitest's `related` run in each changed package: the tests that import a changed file (dependants' tests: CI);
// - node --test on the changed tool tests, the test beside each changed tool script, and the tests that read a
//   changed settings, agent, skill, workflow or git hook file.
// Usage: git diff --no-renames --name-only -z <base> <pushed> | node tools/gates/push-check.mjs (from the root).
// The checks read the working tree, which is the pushed commit in the usual push of the checked-out branch.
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

const byName = (a, b) => a.localeCompare(b);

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

// One `vitest related` run per package with changed code, from that package's folder.
function unitTests(root, code) {
  const perPackage = Map.groupBy(code.filter((f) => /^packages\/[^/]+\//.test(f)), (f) => f.split("/").slice(0, 2).join("/"));
  return [...perPackage].map(([dir, changed]) => ({
    name: `unit tests: ${dir}`,
    cwd: dir,
    args: [
      path.join(root, "node_modules/vitest/vitest.mjs"),
      "related", "--run", "--passWithNoTests",
      ...changed.map((f) => f.slice(dir.length + 1)),
    ],
  }));
}

// What to run for these changed files (from the root, forward slashes; deleted ones included). Each check is
// { name, command } for the shell, or { name, args, cwd? } for node.
export function planChecks(root, files) {
  if (!files.length) return [];
  const exists = (f) => existsSync(path.join(root, f));
  const checks = selectStages(root, files)
    .filter(([name, command]) => command && AS_GATE.has(name))
    .map(([name, command]) => ({ name, command }));
  const code = files.filter((f) => CODE.test(f) && exists(f));
  if (code.length) {
    const eslint = ["node_modules/eslint/bin/eslint.js", "--no-warn-ignored", "--format", "tools/eslint-formatter.mjs"];
    checks.push({ name: "lint", args: [...eslint, ...code] });
  }
  checks.push(...unitTests(root, code));
  const tools = toolTests(files, exists);
  if (tools.length) checks.push({ name: "tool tests", args: ["--test", ...tools] });
  return checks;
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
  const files = readFileSync(0, "utf8").split("\0").filter(Boolean);
  const results = await Promise.all(planChecks(root, files).map((check) => runCheck(root, check)));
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
