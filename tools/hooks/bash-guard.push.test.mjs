// bash-guard on a push that deletes a remote branch: the `git push … task/*` allow rules would otherwise let a session
// delete another branch unasked, so by day it asks the owner and unattended it refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runHook, denied, decision, tempRepo } from "./test-helpers.mjs";

const repo = tempRepo();
const guard = (command, args = []) => runHook("bash-guard.mjs", { cwd: repo, tool_name: "Bash", tool_input: { command } }, { args });

const deletes = [
  "git push origin --delete task/1",
  "git push --delete origin task/1",
  "git push origin -d task/1",
  "git push -d origin claude/x",
  "git push -ud origin task/1",
  "git push --dele origin task/1",
  "git push origin :task/1",
  "git push origin :refs/heads/design/x",
  "git push origin task/2 :task/1",
  "git -C . push origin --delete task/1",
  "git status && git push origin :task/1",
  "git push origin \":task/1\"",
  "git push --prune origin refs/heads/*:refs/heads/*",
  "git push --prun origin task/1",
];

const keeps = [
  "git push -u origin task/12",
  "git push origin task/1:task/1",
  "git push origin HEAD:claude/x",
  "git push -n -u origin task/1",
  "git push origin :",
  "git push -o ci.skip origin task/1",
  "git push --dry-run origin task/1",
];

for (const command of deletes) {
  test(`by day, asks before a push that deletes a branch: ${command}`, () => {
    const r = guard(command);
    assert.equal(decision(r), "ask", r.stdout);
    assert.match(r.json.hookSpecificOutput.permissionDecisionReason, /delet/);
  });
  test(`unattended, blocks a push that deletes a branch: ${command}`, () => {
    const r = guard(command, ["--unattended"]);
    assert.ok(denied(r), `expected deny, got ${r.stdout || "nothing"}`);
    assert.match(r.json.hookSpecificOutput.permissionDecisionReason, /delet/);
  });
}

test("pushes that delete nothing are left alone", () => {
  for (const command of keeps) {
    assert.equal(decision(guard(command)), "none", command);
    assert.equal(decision(guard(command, ["--unattended"])), "none", command);
  }
});
