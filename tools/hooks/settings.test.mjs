// Tests for the web, gh and git-hook rules in .claude/settings.json and the agents' own tool limits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const read = (file) => readFileSync(path.join(ROOT, file), "utf8");

function permissions() {
  try {
    return JSON.parse(read(".claude/settings.json")).permissions;
  } catch (err) {
    throw new Error(`.claude/settings.json is not strict JSON, so Claude Code would ignore it: ${err.message}`, { cause: err });
  }
}

function disallowedTools(agent) {
  const line = read(`.claude/agents/${agent}.md`).match(/^disallowedTools:(.*)$/m)?.[1] ?? "";
  return line.split(",").map((t) => t.trim()).filter(Boolean);
}

test("web searches run without asking the owner", () => {
  const { allow, ask, deny } = permissions();
  assert.ok(allow.includes("WebSearch"), "WebSearch is missing from the allow list");
  assert.ok(!ask.includes("WebSearch"), "WebSearch is still on the ask list");
  assert.ok(!deny.includes("WebSearch"), "WebSearch is on the deny list");
});

test("opening a web page runs without asking by day", () => {
  const { allow, ask, deny } = permissions();
  assert.ok(allow.includes("WebFetch"), "WebFetch is missing from the allow list");
  assert.ok(!ask.includes("WebFetch"), "WebFetch is still on the ask list");
  assert.ok(!deny.includes("WebFetch"), "WebFetch is on the deny list");
});

test("bash-guard decides gh api and gh repo; mutating gh auth and gh secret ask while reads don't", () => {
  const { ask } = permissions();
  // An ask rule beats a hook's allow, so these must be off the list for bash-guard to let reads through.
  for (const rule of ["Bash(gh api *)", "Bash(gh repo *)", "Bash(gh auth *)", "Bash(gh secret *)"])
    assert.ok(!ask.includes(rule), `${rule} is still on the ask list`);
  for (const rule of [
    "Bash(gh secret set *)",
    "Bash(gh secret delete *)",
    "Bash(gh secret remove *)",
    "Bash(gh auth login *)",
    "Bash(gh auth logout *)",
    "Bash(gh auth refresh *)",
    "Bash(gh auth token *)",
    "Bash(gh auth switch *)",
    "Bash(gh auth setup-git *)",
  ])
    assert.ok(ask.includes(rule), `${rule} is missing from the ask list`);
});

test("skipping git hooks with --no-verify or -n asks the owner, in Bash and in PowerShell", () => {
  const { allow, ask } = permissions();
  // `git commit *` is allowed, so without these `git commit --no-verify` would run unasked.
  // bash-guard catches the spellings these prefixes miss (git commit -anm, -m x -n); PowerShell has no
  // such hook, so it keeps the broader `* -n *`, which also asks when a message holds " -n ".
  // In Bash, bash-guard asks before core.hooksPath is changed; in PowerShell nothing does, and CI's required checks are
  // the net. No ask rule names the key: a trailing ` *` also matches the bare command, so each one prompted on the
  // plain read (the owner's change, 30 Nov 2026).
  const patterns = ["git commit *--no-verify*", "git commit -n *", "git push *--no-verify*", "git -C * push *--no-verify*"];
  const rules = [...patterns.map((p) => `Bash(${p})`), ...[...patterns, "git commit * -n *"].map((p) => `PowerShell(${p})`)];
  for (const rule of rules) {
    assert.ok(ask.includes(rule), `${rule} is missing from the ask list`);
    assert.ok(!allow.includes(rule), `${rule} is on the allow list`);
  }
  assert.deepEqual(ask.filter((r) => /core\.hookspath/i.test(r)), [], "an ask rule naming core.hooksPath also prompts on the plain read");
});

// P6: what takes effect before any audit runs is guarded where it is written. Settings and the hooks they wire act on
// the session itself, so their edits ask the owner. CI workflows act once pushed, with the repository's secrets; a
// session may edit them, and the rail audit checks them at pull-request time.
// Owner, 30 Nov 2026: of the hook scripts, only the guards that decide a tool call ask, with what they import. The ones
// that only report (env-check, quick-check) and the tests go through the rail audit like the rest.
const GUARDS = ["bash-guard", "gh-api", "shared", "shell-words"];
test("edits ask the owner by day only for settings and the guard hooks (P6)", () => {
  const { ask } = permissions();
  const edits = ask.filter((r) => r.startsWith("Edit("));
  assert.deepEqual(edits, ["Edit(/.claude/settings.json)", "Edit(/.claude/settings.local.json)", ...GUARDS.map((g) => `Edit(/tools/hooks/${g}.mjs)`)]);
  const guards = [...JSON.stringify(JSON.parse(read(".claude/settings.json")).hooks.PreToolUse).matchAll(/CLAUDE_PROJECT_DIR\}\/([^"]+)/g)];
  assert.ok(guards.length > 0);
  for (const [, script] of guards)
    assert.ok(edits.includes(`Edit(/${script})`), `${script} decides tool calls but doesn't ask before an edit`);
});

test("every file a guard hook imports from tools/hooks is a guard too, so its edits ask as well (P6)", () => {
  for (const guard of GUARDS) {
    const imports = [...read(`tools/hooks/${guard}.mjs`).matchAll(/from\s+["']\.\/([\w-]+)\.mjs["']/g)].map((m) => m[1]);
    for (const name of imports) assert.ok(GUARDS.includes(name), `${guard}.mjs imports ${name}.mjs, whose edits don't ask`);
  }
});

// The Notion inbox (AGENTS.md): Claude may search, read and append to the page, nothing wider (#1115), and may never
// delete a Notion page or database (#1212). Both connector names are covered: the claude.ai one and the desktop one.
const NOTION = ["mcp__claude_ai_Notion__", "mcp__87a483d9-4e5a-43ab-9e93-d5787ad4a8b0__"];
test("Notion: only search, fetch and update-page run unasked", () => {
  const { allow } = permissions();
  const allowed = allow.filter((r) => /notion/i.test(r));
  assert.deepEqual(allowed.toSorted(), NOTION.flatMap((s) => ["notion-search", "notion-fetch", "notion-update-page"].map((t) => s + t)).toSorted());
});

test("Notion: deleting a page or a database is denied, and no rule lets it run", () => {
  const { allow, ask, deny } = permissions();
  for (const rule of NOTION.flatMap((s) => [`${s}notion-delete-pages`, `${s}notion-delete-databases`])) {
    assert.ok(deny.includes(rule), `${rule} is not denied`);
    assert.ok(!allow.includes(rule) && !ask.includes(rule), `${rule} is also allowed or asked`);
  }
});

test("marking a pull request ready and turning on auto-merge run without asking", () => {
  const { allow } = permissions();
  for (const rule of ["Bash(gh pr ready *)", "Bash(gh pr merge * --auto --squash)"]) assert.ok(allow.includes(rule), `${rule} is missing`);
});

test("a cloud session pushes its claude/* branch and reads PR checks without asking; main stays denied", () => {
  const { allow, deny } = permissions();
  // Cloud sessions run in the default mode with only this file, and their branches are claude/*.
  const rules = ["Bash(git push -u origin claude/*)", "Bash(git push origin claude/*)", "Bash(gh pr checks *)", "Bash(gh pr diff *)", "Bash(gh run view *)", "Bash(gh run list *)"];
  for (const rule of rules) assert.ok(allow.includes(rule), `${rule} is missing`);
  for (const rule of ["Bash(git push origin main)", "Bash(git push --force *)"]) assert.ok(deny.includes(rule), `${rule} is no longer denied`);
});

test("the settings never name the handoff hook: the user-level copy stays silent in a project that does", () => {
  assert.doesNotMatch(read(".claude/settings.json"), /handoff-nudge/);
});

test("no hook makes a session wait for the gate when a turn ends; the check after each edit stays", () => {
  const { hooks } = JSON.parse(read(".claude/settings.json"));
  assert.doesNotMatch(JSON.stringify(hooks.Stop ?? []), /gate\.mjs/, "the blocking Stop gate is back");
  assert.match(JSON.stringify(hooks.PostToolUse), /tools\/hooks\/quick-check\.mjs/);
});

for (const agent of ["reviewer", "architect"]) {
  test(`the ${agent} agent can't use the web at all`, () => {
    const tools = disallowedTools(agent);
    assert.ok(tools.includes("WebSearch") && tools.includes("WebFetch"), `disallowedTools: ${tools.join(", ")}`);
  });
}

test("history-rewriting git, the web downloaders and publishing are denied in Bash and in PowerShell alike", () => {
  const { deny } = permissions();
  // PowerShell has no bash-guard behind it, so its deny list is the only stop there; `git -C <dir>` spells the same
  // commands from another folder.
  const git = ["push --force *", "push -f *", "push origin main", "push origin main *", "reset --hard *", "clean *", "rebase *", "filter-branch *", "filter-repo *"];
  const commands = [...git.flatMap((g) => [`git ${g}`, `git -C * ${g}`]), "curl *", "wget *", "npx *", "pnpm dlx *", "npm publish *", "pnpm publish *"];
  for (const command of commands)
    for (const shell of ["Bash", "PowerShell"]) assert.ok(deny.includes(`${shell}(${command})`), `${shell}(${command}) is not denied`);
  // Every Bash deny has its PowerShell twin, so a rule added later can't be left for one shell only.
  for (const rule of deny.filter((r) => r.startsWith("Bash(")))
    assert.ok(deny.includes(rule.replace(/^Bash/, "PowerShell")), `${rule} has no PowerShell twin`);
});
