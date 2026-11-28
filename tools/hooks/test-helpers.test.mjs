// Tests for the temp folders in test-helpers.mjs: a test file leaves none behind, and removing them can't hurt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { discard, makeTempDir, writeFiles } from "./test-helpers.mjs";

const HELPERS = pathToFileURL(path.join(import.meta.dirname, "test-helpers.mjs")).href;

// A test file that makes each kind of folder, then checks in a later test that they are still there.
const FIXTURE = `
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { beside, makeTempDir, sh, tempRepo } from ${JSON.stringify(HELPERS)};
const atImport = makeTempDir("td-made-at-import-");
let repo, worktree;
test("makes a repository and a worktree beside it", () => {
  repo = tempRepo();
  worktree = beside(repo, "-wt");
  sh("git", ["worktree", "add", "-q", worktree], repo);
});
test("still has them in a later test", async () => {
  await sleep(50);
  for (const dir of [atImport, repo, worktree]) assert.ok(existsSync(dir), dir);
});
`;

test("every temp folder a test file made is gone once its tests have run", () => {
  const home = makeTempDir("td-helpers-");
  const tmp = path.join(home, "tmp");
  mkdirSync(tmp);
  writeFiles(home, { "fixture.mjs": FIXTURE });
  const env = { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp };
  delete env.NODE_TEST_CONTEXT; // so the fixture reports for itself, not to this test run
  const r = spawnSync(process.execPath, [path.join(home, "fixture.mjs")], { env, encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /pass 2\b/);
  assert.deepEqual(readdirSync(tmp), []);
});

test("a folder that can't be removed never fails a test", () => {
  const held = () => {
    throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
  };
  assert.doesNotThrow(() => discard("held", held));
});

// Some tests link the repository's own node_modules into a temp folder: removing the folder must stop at the link.
test("removing a folder leaves alone what a link inside it points to", () => {
  const target = makeTempDir("td-helpers-target-");
  writeFiles(target, { "keep.txt": "keep", "sub/keep.txt": "keep" });
  const dir = makeTempDir("td-helpers-");
  mkdirSync(path.join(dir, "deeper"));
  symlinkSync(target, path.join(dir, "node_modules"), "junction");
  symlinkSync(target, path.join(dir, "deeper", "link"), "junction");
  discard(dir);
  assert.equal(existsSync(dir), false);
  assert.ok(existsSync(path.join(target, "keep.txt")));
  assert.ok(existsSync(path.join(target, "sub", "keep.txt")));
});

// A folder made any other way is never removed: that is how tens of thousands piled up in %TEMP%.
test("tool tests make their temp folders only through these helpers", () => {
  const tools = path.join(import.meta.dirname, "..");
  const own = ["test-helpers.mjs", "test-helpers.test.mjs"];
  const direct = readdirSync(tools, { recursive: true })
    .filter((file) => /(\.test|test-repo|test-helpers)\.mjs$/.test(file) && !own.includes(path.basename(file)))
    .filter((file) => /\bmkdtemp/.test(readFileSync(path.join(tools, file), "utf8")));
  assert.deepEqual(direct, []);
});
