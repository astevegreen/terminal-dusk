// The pre-push check's plan: which fast checks a set of changed files gets (push-check.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { planChecks } from "./push-check.mjs";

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

test("with nothing changed it passes without running anything", () => {
  assert.deepEqual(planChecks(ROOT, []), []);
  const r = spawnSync(process.execPath, ["tools/gates/push-check.mjs"], { cwd: ROOT, input: "", encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
});
