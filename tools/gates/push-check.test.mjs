// The pre-push check's plan: which fast checks a set of changed files gets (push-check.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { changedFiles, planChecks, runChecks } from "./push-check.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const named = (checks) => checks.map((c) => c.name);
const find = (checks, name) => checks.find((c) => c.name === name);

test("a changed source file is type checked with its dependants, linted alone and gets its related tests", () => {
  const file = "packages/engine/src/index.ts";
  const checks = planChecks(ROOT, [file]);
  const types = find(checks, "type check").command;
  for (const pkg of ["engine", "host", "app"]) assert.match(types, new RegExp(`"\\./packages/${pkg}"`));
  assert.deepEqual(find(checks, "lint").args.slice(-1), [file]);
  const unit = find(checks, "unit tests: packages/engine");
  assert.equal(unit.cwd, "packages/engine");
  assert.deepEqual(unit.args.slice(-2), ["--passWithNoTests", "src/index.ts"]);
  assert.ok(unit.args.includes("related") && unit.args.includes("--run"));
  assert.ok(named(checks).includes("skipped tests") && named(checks).includes("boundary check"));
});

test("a push never runs the slow stages: whole-package tests, all tool tests, the fuzz or the golden replays", () => {
  const checks = planChecks(ROOT, ["packages/engine/src/index.ts", "tools/gates/gate.mjs", "package.json"]);
  for (const slow of ["unit and card tests", "quick fuzz", "golden replays"]) assert.ok(!named(checks).includes(slow), slow);
  assert.ok(!checks.some((c) => c.command?.includes("tools/**")), "every tool test runs on a push");
});

test("a changed tool script runs the test beside it, and a changed tool test runs itself", () => {
  const checks = planChecks(ROOT, ["tools/gates/gate.mjs", "tools/hooks/settings.test.mjs"]);
  assert.deepEqual(find(checks, "tool tests").args, ["--test", "tools/gates/gate.test.mjs", "tools/hooks/settings.test.mjs"]);
});

test("settings, agents, workflows and git hooks run the tool tests that read them", () => {
  const tests = (file) => find(planChecks(ROOT, [file]), "tool tests")?.args.slice(1);
  assert.deepEqual(tests(".claude/settings.json"), ["tools/hooks/settings.test.mjs"]);
  assert.deepEqual(tests(".github/workflows/ci.yml"), ["tools/gates/workflows.test.mjs"]);
  assert.deepEqual(tests("tools/git-hooks/pre-push"), ["tools/git-hooks/pre-push.test.mjs"]);
});

test("a deleted file still type checks the package it left, and nothing tries to lint or test it", () => {
  const checks = planChecks(ROOT, ["packages/host/src/no-such-file.ts"]);
  assert.match(find(checks, "type check").command, /"\.\/packages\/host"/);
  assert.equal(find(checks, "lint"), undefined);
  assert.equal(find(checks, "unit tests: packages/host"), undefined);
});

test("changed card data is validated", () => {
  assert.ok(named(planChecks(ROOT, ["packages/content/cards/x.json"])).includes("content check"));
});

test("a long list of changed files is split so no command passes Windows' command-line limit", () => {
  const src = readdirSync(path.join(ROOT, "packages/engine/src")).filter((f) => f.endsWith(".ts")).slice(0, 12);
  assert.ok(src.length >= 6, "too few engine files to split");
  const files = src.map((f) => `packages/engine/src/${f}`);
  const maxChars = 120;
  const checks = planChecks(ROOT, files, { maxChars });
  const lint = checks.filter((c) => c.name.startsWith("lint"));
  const unit = checks.filter((c) => c.name.startsWith("unit tests: packages/engine"));
  const size = (list) => list.reduce((n, f) => n + f.length + 1, 0);
  for (const [group, given] of [[lint, (c) => c.args.filter((a) => files.includes(a))], [unit, (c) => c.args.filter((a) => a.startsWith("src/"))]]) {
    assert.ok(group.length > 1, `${group[0]?.name} was not split`);
    for (const c of group) assert.ok(size(given(c)) <= maxChars, `${c.name} passes ${size(given(c))} characters`);
    assert.equal(group.flatMap(given).length, files.length, "a file was lost or repeated");
    assert.match(group[0].name, / \(1 of \d+\)$/);
  }
  // One file over the limit still runs, alone.
  assert.equal(planChecks(ROOT, files.slice(0, 1), { maxChars: 5 }).filter((c) => c.name.startsWith("lint")).length, 1);
  // The usual push stays one lint and one test run per package.
  assert.deepEqual(named(planChecks(ROOT, files)).filter((n) => /^(lint|unit)/.test(n)), ["lint", "unit tests: packages/engine"]);
});

test("the Vitest runs go one at a time, beside the other checks, and results keep the plan's order", async () => {
  const checks = ["type check", "unit tests: packages/a", "lint", "unit tests: packages/b (1 of 2)", "unit tests: packages/b (2 of 2)"].map(
    (name) => ({ name }),
  );
  let units = 0;
  let most = 0;
  let others = 0;
  let besides = false;
  const run = async ({ name }) => {
    const unit = name.startsWith("unit tests");
    if (unit) {
      units += 1;
      most = Math.max(most, units);
      besides ||= others > 0;
    } else others += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (unit) units -= 1;
    else others -= 1;
    return { name, ok: true, out: "" };
  };
  const results = await runChecks(checks, run);
  assert.equal(most, 1, "two Vitest runs at once");
  assert.ok(besides, "the other checks waited for the Vitest runs");
  assert.deepEqual(results.map((r) => r.name), checks.map((c) => c.name));
});

test("a file named by several pushed branches is checked once", () => {
  assert.deepEqual(changedFiles("a\0b\0a\0"), ["a", "b"]);
});

test("with nothing changed it passes without running anything", () => {
  assert.deepEqual(planChecks(ROOT, []), []);
  const r = spawnSync(process.execPath, ["tools/gates/push-check.mjs"], { cwd: ROOT, input: "", encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
});
