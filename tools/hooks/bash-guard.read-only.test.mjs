// bash-guard --read-only (reviewer, architect, scout, Explore): the forms of reading it takes, and the look-alikes
// that would write a file, run a program or leave this repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { runHook, denied, tempRepo, beside, sh, writeFiles } from "./test-helpers.mjs";

const posix = (p) => realpathSync.native(p).replaceAll("\\", "/");
const repo = tempRepo({ "packages/ai/x.ts": "x\n" });
const worktreeDir = beside(repo, "-wt");
sh("git", ["worktree", "add", "-q", worktreeDir, "-b", "task/1"], repo);
const root = posix(repo);
const worktree = posix(worktreeDir);
const other = posix(tempRepo());
writeFiles(repo, { "a b/y.ts": "y\n" });

const guard = (command) => runHook("bash-guard.mjs", { cwd: repo, tool_name: "Bash", tool_input: { command } }, { args: ["--read-only"] });

const reads = [
  // cd into this repository or one of its worktrees
  "cd packages/ai && cat x.ts",
  `cd ${root}/packages/ai; git log --oneline -2`,
  `cd "${worktree}" && git diff`,
  `cd "${root}/a b" && cat y.ts`,
  `cd packages; cd ${worktree}`,
  // git -C <dir>, with the subcommands that were allowed before
  `git -C ${worktree} diff origin/main...HEAD -- packages | cut -c1-200`,
  `git -C "${root}" log --format='%h %s'`,
  "git -C packages/ai status --short",
  `git -C ${worktree} fetch -q origin`,
  `git -C ${worktree} grep -n --extended-regexp "a|b" -- "*.ts" ":!*.test.ts"`,
  `cd packages && git -C ${worktree} show HEAD`,
  // cut, and sed that prints line ranges
  "git grep -n x | cut -c1-220",
  "cut -d: -f1,2 packages/ai/x.ts",
  "sed -n 10,40p packages/ai/x.ts",
  "sed -n '1,5p;60,99p' packages/ai/x.ts packages/x.ts",
  "sed -n \"7p\" packages/ai/x.ts | head -3",
  "sed -n 5,+3p packages/ai/x.ts",
  "git show HEAD:README.md | sed -n 3p",
];

const refused = [
  // folders outside this repository, and words bash would read differently
  `cd ${other} && git diff`,
  `git -C ${other} status`,
  "cd .. && git status",
  "cd",
  "cd -",
  "cd ~",
  "cd $HOME",
  "cd \"$(git log -1)\"",
  "cd packages/*",
  "cd nowhere",
  "cd -P packages",
  "cd packages ai",
  "cd .git && git status",
  `cd ${root}/.git/hooks`,
  "cd packages && cd ai", // a relative folder after a cd: nobody can say where it is
  "(cd packages) && git -C .. log",
  // what follows is still checked
  "cd packages && rm x.ts",
  "cd packages && node x.mjs",
  "cd packages > out.txt",
  // git -C with a subcommand or an option that isn't reading
  `git -C ${worktree} commit -m x`,
  `git -C ${worktree} checkout main`,
  `git -C ${worktree} config user.name x`,
  `git -C ${worktree} -c core.pager=x log`,
  `git -C packages -C ${other} log`,
  `git -C ${worktree} diff --output=x`,
  `git -C ${worktree} diff --"output"=x`,
  `git -C ${worktree} fetch origin main:main`,
  "git --git-dir=.git log",
  "git grep -Ovi x",
  "git grep -nO x",
  "git grep --open-files-in-pager=vi x",
  "git grep --op=vi x",
  "git fetch --upload-pack=x origin",
  // git words that bash may turn into such an option
  "git diff {--output=x,HEAD}",
  "git diff $Z--output=x",
  "git diff -{-output=x,p}",
  "git diff --out$Z",
  "git grep $Z-Ovi x",
  "git diff $(git log -1 --format=--output=x.txt)",
  "git diff $'\\055\\055output=x.txt'",
  "git grep $'\\055Ovi' x",
  // a sed script that bash may expand
  "sed -n $p 'w out.txt' packages/ai/x.ts",
  "sed -n $p '1e touch x' packages/ai/x.ts",
  "sed -n \"$p\" packages/ai/x.ts",
  "sed -n 5,$p packages/ai/x.ts",
  // sed that edits, writes, runs or reads a script, and files bash would expand
  "sed -i 5p packages/ai/x.ts",
  "sed -n -i 5p packages/ai/x.ts",
  "sed -n 5p -i packages/ai/x.ts",
  "sed -n 5p packages/ai/x.ts --in-place",
  "sed 5p packages/ai/x.ts",
  "sed -n '5w out.txt' packages/ai/x.ts",
  "sed -n '1,5p;w out.txt' packages/ai/x.ts",
  "sed -n '1e touch x' packages/ai/x.ts",
  "sed -n '5p\nw out.txt' packages/ai/x.ts",
  "sed -n 's/a/b/pw out.txt' packages/ai/x.ts",
  "sed -n '/x/p' packages/ai/x.ts",
  "sed -n -f script.sed packages/ai/x.ts",
  "sed -n -e 5p packages/ai/x.ts",
  "sed -n 5p $F",
  "sed -n 5p packages/*",
  "sed -n 5p \"-\"i",
  "sed -n 5p > out.txt",
  "sed -n 5p .env",
  "sed -n 5p < .env",
  "sed -n",
  "cut -c1-5 .env",
  "cut -c1-5 x > y",
];

for (const command of reads) test(`read-only runs: ${command.replaceAll(root, "<repo>")}`, () => assert.equal(guard(command).stdout, ""));
for (const command of refused) {
  test(`read-only refuses: ${JSON.stringify(command.replaceAll(root, "<repo>"))}`, () => {
    const r = guard(command);
    assert.ok(denied(r), `expected deny, got ${r.stdout || "nothing"}`);
  });
}
