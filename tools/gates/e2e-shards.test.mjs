import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { e2eFiles, medianDurations, parseLog, shardFiles, weights } from "./e2e-shards.mjs";

const SCRIPT = path.join(import.meta.dirname, "e2e-shards.mjs");
const DURATIONS = JSON.parse(readFileSync(path.join(import.meta.dirname, "e2e-durations.json"), "utf8"));
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

test("every e2e test file runs in exactly one shard, whatever the shard count", () => {
  const files = e2eFiles();
  assert.ok(files.length > 50, `only ${files.length} e2e files found`);
  for (const count of [1, 3, 5, 8]) {
    const all = shardFiles(files, DURATIONS, count).flatMap((s) => s.files);
    assert.deepEqual(
      all.toSorted((a, b) => a.localeCompare(b)),
      files,
      `${count} shards`,
    );
  }
});

test("the CI shards are within a minute of each other's test time", () => {
  const shards = shardFiles(e2eFiles(), DURATIONS, 5).map((s) => s.seconds);
  // Each shard runs two workers, so a minute of a shard's time is two minutes of test time.
  assert.ok(Math.max(...shards) - Math.min(...shards) <= 120, shards.join(", "));
});

test("heaviest files spread first, and a file with no measured time weighs the average", () => {
  const files = ["e2e/a.e2e.ts", "e2e/b.e2e.ts", "e2e/c.e2e.ts", "e2e/new.e2e.ts"];
  const durations = { "a.e2e.ts": 90, "b.e2e.ts": 60, "c.e2e.ts": 30 };
  assert.equal(weights(files, durations).get("e2e/new.e2e.ts"), 60);
  assert.deepEqual(shardFiles(files, durations, 2), [
    { files: ["e2e/a.e2e.ts", "e2e/c.e2e.ts"], seconds: 120 },
    { files: ["e2e/b.e2e.ts", "e2e/new.e2e.ts"], seconds: 120 },
  ]);
});

test("a list-reporter log gives each file's seconds, colour codes and both projects included", () => {
  const esc = String.fromCodePoint(27);
  const log = [
    `2026-12-05T03:24:51Z ${esc}[32m  ✓${esc}[39m    1 [phone 844x390] › e2e/home.e2e.ts:33:7 › opens ${esc}[2m(1.5s)${esc}[22m`,
    "2026-12-05T03:24:52Z   ✓    2 [desktop 1280x800] › e2e/home.e2e.ts:33:7 › opens (500ms)",
    "2026-12-05T03:24:53Z   ✓    3 [desktop 1280x800] › e2e/big.e2e.ts:140:3 › walks every state (1.5m)",
    "2026-12-05T03:24:54Z   Slow test file: [desktop 1280x800] › e2e/big.e2e.ts (5.2m)",
  ].join("\n");
  assert.deepEqual(parseLog(log), { "home.e2e.ts": 2, "big.e2e.ts": 90 });
  assert.deepEqual(medianDurations([{ "a.e2e.ts": 10 }, { "a.e2e.ts": 30, "b.e2e.ts": 5 }, { "a.e2e.ts": 20 }]), {
    "a.e2e.ts": 20,
    "b.e2e.ts": 5,
  });
});

test("the command prints one shard's files, and refuses a shard out of range or an empty one", () => {
  const out = run("--shard", "2/5");
  assert.equal(out.status, 0, out.stderr);
  const files = out.stdout.trim().split("\n");
  assert.deepEqual(files, shardFiles(e2eFiles(), DURATIONS, 5)[1].files);
  assert.equal(run("--shard", "6/5").status, 2);
  assert.equal(run("--shard", "x").status, 2);
  assert.equal(run("2/5").status, 2, "a shard without --shard");
  assert.equal(run("--shard", "500/500").status, 1, "an empty shard would make playwright run every file");
});
