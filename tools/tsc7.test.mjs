// tools/tsc7.mjs starts TypeScript 7's compiler, and a type error fails the run (the gate's type check relies on it).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { makeTempDir } from "./hooks/test-helpers.mjs";
import path from "node:path";
import { test } from "node:test";

const script = path.join(import.meta.dirname, "tsc7.mjs");
const run = (args, cwd) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8", windowsHide: true });

test("it runs TypeScript 7", () => {
  const r = run(["-v"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Version 7\./);
});

const project = (code) => {
  const dir = makeTempDir("tsc7-");
  writeFileSync(
    path.join(dir, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, files: ["a.ts"] }),
  );
  writeFileSync(path.join(dir, "a.ts"), code);
  return dir;
};

test("clean code passes", () => {
  const r = run(["-p", "tsconfig.json"], project("export const n: number = 1;\n"));
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("a type error fails the run and names the error", () => {
  const r = run(["-p", "tsconfig.json"], project('export const n: number = "one";\n'));
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /TS2322/);
});

test("every package's typecheck script uses TypeScript 7", () => {
  const root = path.join(import.meta.dirname, "..");
  for (const name of ["ai", "app", "content", "engine", "host", "server"]) {
    const { scripts } = JSON.parse(readFileSync(path.join(root, "packages", name, "package.json"), "utf8"));
    assert.match(scripts.typecheck, /^node \.\.\/\.\.\/tools\/tsc7\.mjs -p /, name);
    assert.doesNotMatch(scripts.typecheck, /(^|&& )tsc /, name);
  }
});
