import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { tempRepo, writeFiles } from "../hooks/test-helpers.mjs";
import { firstErrors, lintableTools, missingInstall, selectStages } from "./gate.mjs";

// A throwaway repository with a copy of the gate and two tool tests that always fail: one outside
// tools/hooks/ and one at the top of tools/. If the "tool tests" stage runs, the gate fails and names both.
const failing = (name) => `import { test } from "node:test";\ntest(${JSON.stringify(name)}, () => { throw new Error("tripwire"); });\n`;
const repoWithToolTests = () =>
  tempRepo({
    "tools/gates/gate.mjs": readFileSync(path.join(import.meta.dirname, "gate.mjs"), "utf8"),
    "tools/lib/nested.test.mjs": failing("nested tool test ran"),
    "tools/top.test.mjs": failing("top-level tool test ran"),
  });

// node --test marks the files it runs with NODE_TEST_CONTEXT, and a `node --test` started with it set
// skips every file and passes. Drop it so the gate runs the way `pnpm gate` does.
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
const gate = (repo, args = []) =>
  spawnSync(process.execPath, ["tools/gates/gate.mjs", ...args], { cwd: repo, env, encoding: "utf8", windowsHide: true });

const assertToolTestsRan = (r) => {
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^GATE FAILED at: tool tests$/m);
  assert.match(r.stdout, /nested tool test ran/);
  assert.match(r.stdout, /top-level tool test ran/);
  assert.match(r.stdout, /^Reproduce: node --test "tools\/\*\*\/\*\.test\.mjs"$/m);
};

test("a change under tools/ runs every tool test, not just the hook tests", () => {
  const repo = repoWithToolTests();
  writeFiles(repo, { "tools/lib/helper.mjs": "export const x = 1;\n" });
  assertToolTestsRan(gate(repo));
});

test("a change to the Claude Code settings alone runs the tool tests", () => {
  const repo = repoWithToolTests();
  writeFiles(repo, { ".claude/settings.json": "{}\n" });
  assertToolTestsRan(gate(repo));
});

test("--all runs the tool tests even when nothing changed", () => {
  assertToolTestsRan(gate(repoWithToolTests(), ["--all"]));
});

test("a change outside tools/ and .claude/ leaves the tool tests out", () => {
  const repo = repoWithToolTests();
  writeFiles(repo, { "docs/notes.md": "notes\n" });
  const r = gate(repo);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout, "");
});

// A throwaway repository with the gate and the skipped-test scan. The fixture writes ^ for the dot,
// so this file never trips the scan itself.
const repoWithScan = () =>
  tempRepo({
    "tools/gates/gate.mjs": readFileSync(path.join(import.meta.dirname, "gate.mjs"), "utf8"),
    "tools/gates/skipped-tests.mjs": readFileSync(path.join(import.meta.dirname, "skipped-tests.mjs"), "utf8"),
  });

test("a skipped test anywhere fails the gate at the skipped tests stage", () => {
  const repo = repoWithScan();
  writeFiles(repo, { "packages/engine/src/deck.test.ts": `import { it } from "vitest";\nit^skip("draws", () => {});\n`.replaceAll("^", ".") });
  const r = gate(repo);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^GATE FAILED at: skipped tests$/m);
  assert.match(r.stdout, /^packages\/engine\/src\/deck\.test\.ts:2: /m);
  assert.match(r.stdout, /^Reproduce: node tools\/gates\/skipped-tests\.mjs$/m);
});

test("with no skipped tests the skipped tests stage passes silently", () => {
  const repo = repoWithScan();
  writeFiles(repo, { "packages/engine/src/deck.test.ts": `import { it } from "vitest";\nit("draws", () => {});\n` });
  const r = gate(repo);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout, "");
});

// A workspace laid out like the real one: each package.json names its workspace dependencies, and the
// root has the fuzz and golden scripts. The dependency graph is the one the packages have today.
const manifest = (name, dependencies = {}, devDependencies = {}) =>
  JSON.stringify({ name: `@terminal-dusk/${name}`, dependencies, devDependencies });
const ws = (...names) => Object.fromEntries(names.map((n) => [`@terminal-dusk/${n}`, "workspace:*"]));
const workspaceRoot = () =>
  tempRepo({
    "package.json": JSON.stringify({ scripts: { "fuzz:quick": "x", "golden:check": "x", boundaries: "x" } }),
    "pnpm-workspace.yaml": "packages:\n  - packages/*\n",
    "packages/engine/package.json": manifest("engine"),
    "packages/content/package.json": manifest("content", ws("engine")),
    "packages/host/package.json": manifest("host", ws("engine", "content")),
    "packages/ai/package.json": manifest("ai", ws("engine", "content")),
    "packages/app/package.json": manifest("app", { ...ws("ai", "engine", "host"), react: "^19.0.0" }),
    "packages/server/package.json": manifest("server", ws("engine", "content", "host")),
    "packages/docs/package.json": manifest("docs"),
  });
const command = (stages, name) => stages.find(([stage]) => stage === name)?.[1] ?? null;
const filtered = (stages) => [...(command(stages, "type check") ?? "").matchAll(/--filter "\.\/([^"]+)"/g)].map((m) => m[1]);

test("a change to the engine also checks every package that depends on it", () => {
  const stages = selectStages(workspaceRoot(), ["packages/engine/src/rng.ts"]);
  const expected = ["packages/ai", "packages/app", "packages/content", "packages/engine", "packages/host", "packages/server"];
  assert.deepEqual(filtered(stages).sort(), expected);
  assert.equal(command(stages, "lint")?.replace(/ \w+$/, ""), command(stages, "type check").replace(/ \w+$/, ""), "lint");
  // The same packages, one at a time: the tests' own workers already fill the cores.
  assert.equal(
    command(stages, "unit and card tests"),
    command(stages, "type check").replace(/ run --if-present \w+$/, " --workspace-concurrency=1 run --if-present test"),
  );
});

test("a change to host also checks app and server, but not the packages host depends on", () => {
  const stages = selectStages(workspaceRoot(), ["packages/host/src/match.ts"]);
  assert.deepEqual(filtered(stages).sort(), ["packages/app", "packages/host", "packages/server"]);
});

test("a dependency listed only in devDependencies counts too", () => {
  const root = workspaceRoot();
  writeFiles(root, { "packages/docs/package.json": manifest("docs", {}, ws("app")) });
  assert.deepEqual(filtered(selectStages(root, ["packages/app/src/App.tsx"])).sort(), ["packages/app", "packages/docs"]);
});

test("a package nothing depends on checks only itself", () => {
  assert.deepEqual(filtered(selectStages(workspaceRoot(), ["packages/server/src/submit.ts"])), ["packages/server"]);
});

test("a change under tests/ alone runs the quick fuzz and the golden replays", () => {
  const stages = selectStages(workspaceRoot(), ["tests/fuzz/cards.test.ts"]);
  assert.equal(command(stages, "quick fuzz"), "pnpm run fuzz:quick");
  assert.equal(command(stages, "golden replays"), "pnpm run golden:check");
});

test("a change to the content package or the app's sounds folder runs the content check; other app files do not", () => {
  const root = workspaceRoot();
  writeFiles(root, { "package.json": JSON.stringify({ scripts: { "content:check": "x" } }) });
  const check = (file) => command(selectStages(root, [file]), "content check");
  assert.equal(check("packages/content/cards/early/c1.json"), "pnpm run content:check");
  assert.equal(check("packages/app/public/sounds/manifest.json"), "pnpm run content:check");
  assert.equal(check("packages/app/src/App.tsx"), null);
});

test("a change to the root ESLint config or its bulk suppressions checks every package", () => {
  for (const file of ["eslint.config.js", "eslint-suppressions.json"])
    assert.equal(filtered(selectStages(workspaceRoot(), [file])).length, 7, file);
});

test("a docs-only change runs no fuzz", () => {
  const stages = selectStages(workspaceRoot(), ["docs/notes.md"]);
  assert.equal(command(stages, "quick fuzz"), null);
  assert.equal(command(stages, "type check"), null);
});

// tests/ imports ai, content, engine, host and server, so a change to any of them can break tests/'s own type check
// (#860's new SubmitDeps field did). Only the cross-package suites' folder gets the stage, and only if it has a tsconfig.
const testsTypeCheck = "node tools/tsc7.mjs -p tests/tsconfig.json";
const withTestsConfig = () => {
  const root = workspaceRoot();
  writeFiles(root, { "tests/tsconfig.json": "{}\n" });
  return root;
};

test("a change to a package that tests/ imports type-checks tests/", () => {
  const root = withTestsConfig();
  for (const file of ["packages/server/src/submit.ts", "packages/ai/src/pick.ts", "packages/engine/src/rng.ts", "tests/fuzz/a.test.ts", "package.json"])
    assert.equal(command(selectStages(root, [file]), "tests type check"), testsTypeCheck, file);
  assert.equal(command(selectStages(root, null), "tests type check"), testsTypeCheck);
});

test("a change that tests/ does not import leaves its type check out", () => {
  const root = withTestsConfig();
  for (const file of ["packages/app/src/App.tsx", "docs/notes.md"])
    assert.equal(command(selectStages(root, [file]), "tests type check"), null, file);
});

test("with no tests/tsconfig.json there is no tests type check to run", () => {
  assert.equal(command(selectStages(workspaceRoot(), ["packages/engine/src/rng.ts"]), "tests type check"), null);
});

test("changed tools scripts are linted, other files and deleted scripts are not", () => {
  const root = workspaceRoot();
  writeFiles(root, { "eslint.config.js": "export default [];\n", "tools/a.mjs": "export const a = 1;\n", "tools/lib/b.js": "exports.b = 1;\n" });
  const lint = (...files) => command(selectStages(root, files), "tools lint");
  assert.equal(lint("tools/a.mjs", "tools/lib/b.js", "docs/x.md"), 'pnpm exec eslint --format tools/eslint-formatter.mjs "tools/a.mjs" "tools/lib/b.js"');
  assert.equal(lint("tools/gone.mjs"), null);
  assert.equal(lint("tools/data.json", "packages/engine/src/rng.ts"), null);
  assert.equal(lint(), null);
});

test("verify, and a change to the lint config or its suppressions, lint all of tools/", () => {
  const root = workspaceRoot();
  writeFiles(root, { "eslint.config.js": "export default [];\n", "tools/a.mjs": "export const a = 1;\n" });
  const all = 'pnpm exec eslint --format tools/eslint-formatter.mjs "tools"';
  assert.deepEqual(lintableTools(root, null), ["tools"]);
  assert.equal(command(selectStages(root, null), "tools lint"), all);
  for (const file of ["eslint.config.js", "eslint-suppressions.json"]) assert.equal(command(selectStages(root, [file]), "tools lint"), all, file);
  assert.equal(command(selectStages(root, ["package.json"]), "tools lint"), null);
});

test("a repository without an ESLint config has no tools lint", () => {
  const root = workspaceRoot();
  writeFiles(root, { "tools/a.mjs": "export const a = 1;\n" });
  assert.equal(command(selectStages(root, ["tools/a.mjs"]), "tools lint"), null);
});

test("the install check names each dependency a package or the root lacks in node_modules", () => {
  const root = tempRepo({
    "package.json": JSON.stringify({ devDependencies: { eslint: "^9" } }),
    "packages/a/package.json": JSON.stringify({ name: "a", dependencies: { react: "^19", left: "^1" } }),
    "node_modules/eslint/package.json": "{}\n",
    "packages/a/node_modules/react/package.json": "{}\n",
    "packages/a/node_modules/@scope/there/package.json": "{}\n",
  });
  writeFiles(root, { "packages/a/package.json": JSON.stringify({ name: "a", dependencies: { react: "^19", left: "^1", "@scope/there": "1", "@scope/gone": "1" } }) });
  assert.deepEqual(missingInstall(root, ["packages/a"]), ["packages/a: left", "packages/a: @scope/gone"]);
  assert.deepEqual(missingInstall(root, []), []);
  assert.deepEqual(missingInstall(tempRepo({ "package.json": JSON.stringify({ dependencies: { x: "1" } }) }), []), ["(root): x"]);
});

test("an uninstalled workspace fails the gate at the install check, naming the fix", () => {
  const root = workspaceRoot();
  writeFiles(root, { "tools/gates/gate.mjs": readFileSync(path.join(import.meta.dirname, "gate.mjs"), "utf8"), "packages/app/src/App.tsx": "export {};\n" });
  const r = gate(root);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^GATE FAILED at: install check$/m);
  assert.match(r.stdout, /^packages\/app: react$/m);
  assert.match(r.stdout, /^Reproduce: pnpm install --frozen-lockfile$/m);
});

test("a failing test's name shows even after 50 'checks did not run' notices", () => {
  const notices = Array.from({ length: 55 }, (_, i) =>
    `stderr | src/migrations/check${i}.test.ts:12:5\nthe check ${i}: checks did not run: no local Supabase keys. Start the stack.`).join("\n");
  const out = `${notices}\n FAIL  src/submit.test.ts > submit > rejects a late answer\nAssertionError: expected 1 to be 2\n`;
  const shown = firstErrors(out);
  assert.ok(shown.some((l) => l.includes("rejects a late answer")), shown.join("\n"));
  assert.ok(shown.every((l) => !/did not run/.test(l)));
  assert.ok(shown.length <= 40);
});

test("when notices are all the output has, the report still shows them", () => {
  assert.deepEqual(firstErrors("the check: checks did not run: no local Supabase keys.\n"), ["the check: checks did not run: no local Supabase keys."]);
});
