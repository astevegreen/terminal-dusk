// Tests for the web, gh and git-hook rules in .claude/settings.json, the night shift's web block and the agents' own tool limits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { LOCKED, UNATTENDED_LOCKED } from "./shared.mjs";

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

test("the night shift can't open web pages", () => {
  const front = read(".claude/skills/night-shift/SKILL.md").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  assert.match(front, /- matcher: "WebFetch"\s+hooks:\s+- type: command\s+command: node "\$CLAUDE_PROJECT_DIR\/tools\/hooks\/no-web\.mjs"/);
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

test("skipping git hooks always asks the owner, in Bash and in PowerShell", () => {
  const { allow, ask } = permissions();
  // `git commit *` is allowed, so without these `git commit --no-verify` would run unasked.
  // bash-guard catches the spellings these prefixes miss (git commit -anm, -m x -n); PowerShell has no
  // such hook, so it keeps the broader `* -n *`, which also asks when a message holds " -n ".
  // Pointing core.hooksPath elsewhere is refused by hookspath-ask in every spelling, so no ask rule names the key: a
  // trailing ` *` also matches the bare command, so each one prompted on the plain read (the owner's change, 30 Nov 2026).
  const patterns = ["git commit *--no-verify*", "git commit -n *", "git push *--no-verify*", "git -C * push *--no-verify*"];
  const rules = [...patterns.map((p) => `Bash(${p})`), ...[...patterns, "git commit * -n *"].map((p) => `PowerShell(${p})`)];
  for (const rule of rules) {
    assert.ok(ask.includes(rule), `${rule} is missing from the ask list`);
    assert.ok(!allow.includes(rule), `${rule} is on the allow list`);
  }
  assert.deepEqual(ask.filter((r) => /core\.hookspath/i.test(r)), [], "an ask rule naming core.hooksPath also prompts on the plain read");
});

// P6: what takes effect before any audit runs is guarded where it is written. Settings and the hooks they wire act on
// the session itself, so by day their edits ask the owner. CI workflows act once pushed, with the repository's
// secrets, which the owner keeps: an unattended session can't write them at all (file-lock, bash-guard --unattended),
// while a day session, with the owner there, may, and the rail audit checks them at pull-request time.
// Owner, 30 Nov 2026: of the hook scripts, only the guards that decide a tool call ask, with what they import. The ones
// that only report (env-check, quick-check, gate, handoff-nudge) and the tests go through the rail audit like the rest.
const GUARDS = ["bash-guard", "gh-api", "shared", "shell-words", "hookspath-ask", "file-lock", "no-plugin-writes", "no-web"];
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

test("CI workflows, which run with the repository's secrets once pushed, are Locked for unattended sessions (P6)", () => {
  assert.ok(UNATTENDED_LOCKED.includes(".github/workflows/"), "an unattended lane could push a workflow that reads the secrets");
  assert.ok(!LOCKED.includes(".github/workflows/"), "by day the owner is in the session; the rail audit checks workflows");
  const workflows = readdirSync(path.join(ROOT, ".github", "workflows"));
  const usesSecrets = workflows.filter((f) => /\$\{\{\s*secrets\./.test(read(`.github/workflows/${f}`)));
  assert.ok(usesSecrets.length > 0, "no workflow reads a secret: this test no longer says why workflows are Locked");
  // The unattended sessions run the guard that enforces it.
  assert.match(read(".claude/agents/implementer.md"), /tools\/hooks\/file-lock\.mjs"/);
  for (const file of [".claude/agents/implementer.md", ".claude/skills/night-shift/SKILL.md"])
    assert.match(read(file), /tools\/hooks\/bash-guard\.mjs" --unattended/, file);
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

test("the handoff hook runs when a turn ends and when a session starts or is cleared", () => {
  const { hooks } = JSON.parse(read(".claude/settings.json"));
  const runs = (groups) => groups.some((g) => g.hooks.some((h) => h.args?.some((a) => a.endsWith("tools/hooks/handoff-nudge.mjs"))));
  assert.ok(runs(hooks.Stop), "handoff-nudge.mjs is missing from Stop");
  const starts = hooks.SessionStart.filter((g) => runs([g])).map((g) => g.matcher);
  assert.deepEqual(starts, ["startup|clear"]);
});

test("no hook makes a session wait for the gate when a turn ends; the check after each edit stays", () => {
  const { hooks } = JSON.parse(read(".claude/settings.json"));
  assert.doesNotMatch(JSON.stringify(hooks.Stop), /gate\.mjs/, "the blocking Stop gate is back");
  assert.match(JSON.stringify(hooks.PostToolUse), /tools\/hooks\/quick-check\.mjs/);
  // Night lanes have nobody watching, so the implementer keeps its own gate.
  assert.match(read(".claude/agents/implementer.md"), /Stop:\s+- hooks:\s+- type: command\s+command: node "\$CLAUDE_PROJECT_DIR\/tools\/hooks\/gate\.mjs"/);
});

test("every Bash and PowerShell call passes the hookspath ask (any spelling of core.hooksPath)", () => {
  const { hooks } = JSON.parse(read(".claude/settings.json"));
  const ask = hooks.PreToolUse?.find((h) => /hookspath-ask\.mjs/.test(JSON.stringify(h)));
  assert.ok(ask, "PreToolUse does not wire tools/hooks/hookspath-ask.mjs");
  assert.equal(ask.matcher, "Bash|PowerShell");
});

for (const agent of ["implementer", "reviewer", "architect"]) {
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
