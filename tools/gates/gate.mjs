// `pnpm gate`: check only what changed, stage by stage, stopping at the first failure.
// Prints nothing when green. On failure prints the stage, the first errors (at most 40 lines)
// and the command that reproduces it. `--all` checks everything (CI).
// Stages whose scripts don't exist yet are skipped, so the gate grows with the repo.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

function git(root, args) {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true }); // NOSONAR (javascript:S4036)
  return r.status === 0 ? r.stdout.trim() : null;
}
const lines = (s) => (s ? s.split(/\r?\n/).filter(Boolean) : []);
const readJson = (f) => {
  try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; }
};

function changedFiles(root) {
  const base = ["origin/main", "main"].find((b) => git(root, ["rev-parse", "--verify", "-q", b]));
  const mergeBase = base && git(root, ["merge-base", base, "HEAD"]);
  const tracked = mergeBase
    ? git(root, ["diff", "--name-only", mergeBase])
    : (git(root, ["diff", "--name-only", "HEAD"]) ?? git(root, ["ls-files"]));
  return [...new Set([...lines(tracked), ...lines(git(root, ["ls-files", "--others", "--exclude-standard"]))])];
}

// Workspace packages: packages/<name> and shells/<name> folders with a package.json.
function workspaces(root) {
  return ["packages", "shells"].flatMap((dir) => {
    const abs = path.join(root, dir);
    if (!existsSync(abs)) return [];
    return readdirSync(abs, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(path.join(abs, d.name, "package.json")))
      .map((d) => ({ rel: `${dir}/${d.name}`, pkg: readJson(path.join(abs, d.name, "package.json")) ?? {} }));
  });
}

// The workspace packages a package.json depends on: its "workspace:" entries.
const workspaceDeps = (pkg) =>
  [pkg.dependencies, pkg.devDependencies].flatMap((deps) =>
    Object.entries(deps ?? {}).filter(([, version]) => String(version).startsWith("workspace:")).map(([name]) => name));

// The changed workspaces plus every workspace that depends on one of them, directly or through another.
function withDependants(all, changed) {
  const relOf = new Map(all.filter((w) => w.pkg.name).map((w) => [w.pkg.name, w.rel]));
  const picked = new Set(changed);
  let grew = true;
  while (grew) {
    grew = false;
    for (const w of all) {
      if (!picked.has(w.rel) && workspaceDeps(w.pkg).some((name) => picked.has(relOf.get(name)))) {
        picked.add(w.rel);
        grew = true;
      }
    }
  }
  return all.map((w) => w.rel).filter((rel) => picked.has(rel));
}

// A change to any of these files checks every package. eslint-suppressions.json counts: lint fails on a suppression
// that no longer matches, in any package.
const rootWideFile = (f) => /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig[^/]*\.json|eslint\.config\.[^/]+|eslint-suppressions\.json)$/.test(f);

// The workspace folders the gate checks for `files` changed (null: all): the changed ones and their dependants.
export function affectedWorkspaces(root, files) {
  const all = files === null;
  const rootWide = all || files.some(rootWideFile);
  const packages = workspaces(root);
  return withDependants(packages, packages.map((w) => w.rel).filter((rel) => rootWide || all || files.some((f) => f.startsWith(`${rel}/`))));
}

// Packages and folders whose code tests/ imports (the cross-package fuzz and golden suites): a change to one of them
// can break tests/'s own type check, as #860's new SubmitDeps field did.
const TESTS_IMPORT = ["packages/ai/", "packages/content/", "packages/engine/", "packages/host/", "packages/server/", "tests/"];

// The tools/ scripts to lint (the packages' own lint scripts never reach tools/): all of tools/ for verify (`files`
// null) and for a change to the lint config or its suppressions, which can change any script's findings; else the
// changed scripts that still exist.
const lintConfigFile = (f) => /^(eslint\.config\.[^/]+|eslint-suppressions\.json)$/.test(f);
export const lintableTools = (root, files) =>
  files === null || files.some(lintConfigFile)
    ? ["tools"]
    : files.filter((f) => /^tools\/.+\.(mjs|cjs|js)$/.test(f) && existsSync(path.join(root, f)));

// The stages to run, as [name, command or null], for `files` changed (null: everything).
export function selectStages(root, files) {
  const all = files === null;
  const touched = (prefix) => all || files.some((f) => f.startsWith(prefix));
  const rootWide = all || files.some(rootWideFile);
  const affected = affectedWorkspaces(root, files);
  const rootScripts = readJson(path.join(root, "package.json"))?.scripts ?? {};
  const isWorkspace = existsSync(path.join(root, "pnpm-workspace.yaml"));
  // tests/ holds the fuzz and golden suites, so a change there runs them.
  const core = ["packages/engine/", "packages/content/", "packages/host/", "tests/"].some(touched);

  const filters = affected.map((w) => `--filter "./${w}"`).join(" ");
  const perPackage = (script, flags = "") => (isWorkspace && affected.length ? `pnpm ${filters}${flags} run --if-present ${script}` : null);
  // One package's Vitest at a time: each run already starts a worker per core, and pnpm's default of four packages at
  // once put up to four times that on the PC, so tests timed out. Measured on the owner's PC (16 cores, all six
  // packages): 143-188 s at four at once, 90-146 s one at a time, the same tests passing.
  const oneAtATime = " --workspace-concurrency=1";
  const rootScript = (script) => (rootScripts[script] ? `pnpm run ${script}` : null);

  const tools = lintableTools(root, files).map((f) => `"${f}"`);
  const testsTypes = rootWide || TESTS_IMPORT.some(touched);

  return [
    ["type check", perPackage("typecheck")],
    // The same TypeScript 7 run suites.mjs starts before the suites, so a change that breaks tests/ fails here, in seconds.
    ["tests type check", testsTypes && existsSync(path.join(root, "tests/tsconfig.json")) ? "node tools/tsc7.mjs -p tests/tsconfig.json" : null],
    ["lint", perPackage("lint")],
    ["tools lint", tools.length && existsSync(path.join(root, "eslint.config.js")) ? `pnpm exec eslint --format tools/eslint-formatter.mjs ${tools.join(" ")}` : null],
    ["boundary check", rootScript("boundaries")],
    // Every change: a skipped, todo or focused test anywhere fails, and the held label never allows one.
    ["skipped tests", existsSync(path.join(root, "tools/gates/skipped-tests.mjs")) ? "node tools/gates/skipped-tests.mjs" : null],
    ["unit and card tests", perPackage("test", oneAtATime)],
    // Quoted so Node expands the pattern itself. A .claude/ change counts too: the hook tests check its settings.
    ["tool tests", touched("tools/") || touched(".claude/") ? 'node --test "tools/**/*.test.mjs"' : null],
    // The sound manifest is content that lives in the app (content-check.mjs, EXTRA_CONTENT).
    ["content check", ["packages/content/", "packages/app/public/sounds/"].some(touched) ? rootScript("content:check") : null],
    ["quick fuzz", core ? rootScript("fuzz:quick") : null],
    ["golden replays", core ? rootScript("golden:check") : null],
  ];
}

// The dependencies the root and the `rels` workspaces name that their node_modules lacks, as "folder: name". A new
// worktree has no install until `pnpm install --frozen-lockfile`, and the stages then fail with errors about missing
// modules instead of the cause.
export function missingInstall(root, rels) {
  const missing = [];
  for (const rel of ["", ...rels]) {
    const pkg = readJson(path.join(root, rel, "package.json"));
    if (!pkg) continue;
    const names = [pkg.dependencies, pkg.devDependencies].flatMap((deps) => Object.keys(deps ?? {}));
    for (const name of names) {
      if (!existsSync(path.join(root, rel, "node_modules", name))) missing.push(`${rel || "(root)"}: ${name}`);
    }
  }
  return missing;
}

// A line that only says some checks did not run (the server's "no local Supabase keys" notices, about 50 of them).
// They are not failures and would fill the report before the failing test's name.
const notice = (l) => /checks? did not run/.test(l);

// Prefer lines that point at a place in the code; fall back to the end of the output. Notices are left out unless
// they are all there is.
export function firstErrors(output) {
  const everything = lines(output);
  const all = everything.some((l) => !notice(l)) ? everything.filter((l) => !notice(l)) : everything;
  const failure = (l) => /^\s*(✖|not ok\b|FAIL\b|[\w.]*Error\b|error\b)/.test(l);
  const located = [...new Set(all.filter((l) =>
    (/[\w/\\-]\.\w+[:(]\d/.test(l) && !/^\s*at .*(node:internal|node_modules|file:\/\/)/.test(l)) || failure(l)))];
  // Failures first: a log's stderr headers ("stderr | file.ts:12:5", one per notice) must not push the failing test off the end.
  const pick = located.length ? [...located.filter(failure), ...located.filter((l) => !failure(l))] : all.slice(-40);
  return pick.length > 40 ? [...pick.slice(0, 39), `... (${pick.length - 39} more)`] : pick;
}

if (import.meta.main) {
  const ROOT = path.resolve(import.meta.dirname, "..", "..");
  const files = process.argv.includes("--all") ? null : changedFiles(ROOT);
  if (files && files.length === 0) process.exit(0);

  const missing = existsSync(path.join(ROOT, "pnpm-workspace.yaml")) ? missingInstall(ROOT, affectedWorkspaces(ROOT, files)) : [];
  if (missing.length) {
    const shown = missing.length > 20 ? [...missing.slice(0, 19), `... (${missing.length - 19} more)`] : missing;
    process.stdout.write(["GATE FAILED at: install check", "Not installed in node_modules:", ...shown, "Reproduce: pnpm install --frozen-lockfile"].join("\n") + "\n");
    process.exit(1);
  }

  for (const [stage, command] of selectStages(ROOT, files)) {
    if (!command) continue;
    const r = spawnSync(command, {
      cwd: ROOT, shell: true, encoding: "utf8", windowsHide: true,
      env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
    });
    if (r.status !== 0) {
      const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
      process.stdout.write([`GATE FAILED at: ${stage}`, ...firstErrors(out), `Reproduce: ${command}`].join("\n") + "\n");
      process.exit(1);
    }
  }
}
