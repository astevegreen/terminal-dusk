import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { changedPaths, docsOnly } from "./docs-only.mjs";
import { sh, tempRepo } from "../hooks/test-helpers.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

test("Markdown or text under docs/, and the root README and SECURITY notes, are docs-only", () => {
  assert.equal(docsOnly(["docs/follow-ups.md"]), true);
  assert.equal(docsOnly(["docs/design/eras.md", "docs/proposals/map-numbers/README.md", "docs/notes.txt"]), true);
  assert.equal(docsOnly(["README.md", "SECURITY.md"]), true);
});

test("a rail doc, a doc a check reads, or any other file runs every job", () => {
  for (const f of [
    "CLAUDE.md",
    "AGENTS.md",
    "GEMINI.md",
    "docs/architecture.md",
    "docs/design/tutorial.md",
    ".claude/agents/reviewer.md",
    ".claude/skills/handoff/SKILL.md",
    ".github/workflows/ci.yml",
    ".github/CODEOWNERS",
    "tools/hooks/quick-check.mjs",
    "tools/gates/docs-only.mjs",
    "docs/proposals/map-balance/option-1-taiwan.json",
    "packages/app/README.md",
    "packages/engine/src/apply.ts",
    "package.json",
    "pnpm-lock.yaml",
  ]) assert.equal(docsOnly(["docs/follow-ups.md", f]), false, f);
});

test("no changed files, or changes that can't be read, are not docs-only", () => {
  assert.equal(docsOnly([]), false);
  assert.equal(docsOnly(null), false);
});

test("moving code, CLAUDE.md or a doc a check reads into docs/ is not docs-only: a rename counts both paths", () => {
  for (const from of ["CLAUDE.md", "docs/design/tutorial.md", "packages/engine/src/apply.ts", ".claude/agents/a.md"]) {
    const repo = tempRepo({ [from]: "the same words on every line\n".repeat(20), "docs/other.md": "other\n" });
    const base = sh("git", ["rev-parse", "HEAD"], repo);
    sh("git", ["mv", from, "docs/moved.md"], repo);
    sh("git", ["commit", "-q", "-m", "move"], repo);
    const files = changedPaths(repo, base);
    assert.deepEqual([...files].sort(), ["docs/moved.md", from].sort(), from);
    assert.equal(docsOnly(files), false, from);
  }
});

test("the command prints false when the base can't be read", () => {
  const run = (args) =>
    spawnSync(process.execPath, [path.join(ROOT, "tools", "gates", "docs-only.mjs"), ...args], { encoding: "utf8" }).stdout;
  assert.equal(run(["--base", "not-a-sha"]), "false\n");
  assert.equal(run([]), "false\n");
});
