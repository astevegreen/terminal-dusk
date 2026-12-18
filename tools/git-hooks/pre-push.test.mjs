// The pre-push hook, run by a real `git push` against a stand-in for push-check.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { sh, tempRepo, writeFiles } from "../hooks/test-helpers.mjs";
import { commit, ROOT, storedMode } from "./test-repo.mjs";

const CHECK = "tools/gates/push-check.mjs";
// Records the files it was given and any GIT_DIR it inherited; fails when a changed file is called broken.txt.
const STAND_IN = `import { readFileSync, writeFileSync } from "node:fs";
const files = readFileSync(0, "utf8").split("\\0").filter(Boolean).sort();
writeFileSync("seen.json", JSON.stringify({ files, gitDir: process.env.GIT_DIR ?? null }));
process.exit(files.includes("broken.txt") ? 1 : 0);
`;

// A repository with this repo's hook and an origin whose main it has pushed, then a branch "work".
function repoWithHook({ check = true, installed = true } = {}) {
  const repo = tempRepo({ ".gitignore": "node_modules\nseen.json\n", "old.txt": "old\n" });
  const origin = tempRepo();
  sh("git", ["config", "receive.denyCurrentBranch", "ignore"], origin);
  mkdirSync(path.join(repo, "tools/git-hooks"), { recursive: true });
  copyFileSync(path.join(ROOT, "tools/git-hooks/pre-push"), path.join(repo, "tools/git-hooks/pre-push"));
  if (check) writeFiles(repo, { [CHECK]: STAND_IN });
  if (installed) mkdirSync(path.join(repo, "node_modules"));
  commit(repo, "add the hook");
  sh("git", ["remote", "add", "origin", origin], repo);
  sh("git", ["push", "-q", "origin", "HEAD:refs/heads/base"], repo);
  sh("git", ["update-ref", "refs/remotes/origin/main", "HEAD"], repo);
  sh("git", ["config", "core.hooksPath", "tools/git-hooks"], repo);
  sh("git", ["switch", "-q", "-c", "work"], repo);
  return repo;
}
const push = (repo, ...args) =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- the real git runs the real hook
  spawnSync("git", ["push", "origin", ...(args.length ? args : ["work"])], {
    cwd: repo,
    encoding: "utf8",
    windowsHide: true,
  });
const seen = (repo) => JSON.parse(readFileSync(path.join(repo, "seen.json"), "utf8"));

test("a push checks what the branch added, changed and deleted since main, without git's own variables", () => {
  const repo = repoWithHook();
  rmSync(path.join(repo, "old.txt"));
  commit(repo, "work", { "new.txt": "new\n" });
  const r = push(repo);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(seen(repo), { files: ["new.txt", "old.txt"], gitDir: null });
});

test("a push of several branches checks what each of them changed, and names the ones not checked out", () => {
  const repo = repoWithHook();
  commit(repo, "work", { "new.txt": "new\n" });
  sh("git", ["switch", "-q", "-c", "other", "refs/remotes/origin/main"], repo);
  commit(repo, "other", { "other.txt": "other\n" });
  const r = push(repo, "work", "other");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(seen(repo).files, ["new.txt", "other.txt"]);
  assert.match(r.stderr, /refs\/heads\/work is not the checked-out commit/);
  assert.doesNotMatch(r.stderr, /refs\/heads\/other is not/);
});

test("a failed check stops the push", () => {
  const repo = repoWithHook();
  commit(repo, "work", { "broken.txt": "x\n" });
  const r = push(repo);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pre-push: the checks above failed/);
});

test("deleting a branch runs nothing", () => {
  const repo = repoWithHook();
  const r = push(repo, ":base");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!existsSync(path.join(repo, "seen.json")));
});

test("a checkout from before the check, or without installed packages, pushes and says so", () => {
  for (const [options, why] of [
    [{ check: false }, /no tools\/gates\/push-check\.mjs/],
    [{ installed: false }, /no node_modules/],
  ]) {
    const repo = repoWithHook(options);
    commit(repo, "work", { "new.txt": "new\n" });
    const r = push(repo);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, why);
  }
});

test("git stores the hook as executable", () => {
  assert.equal(storedMode("tools/git-hooks/pre-push"), "100755");
});
