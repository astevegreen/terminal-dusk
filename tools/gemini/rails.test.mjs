// Tests for agy's merge gate: which diffs touch a rail, how findings and the rail answer are read, and the verdict.
import { test } from "node:test";
import assert from "node:assert/strict";
import { askFirstAvailable, reviewModels } from "./agy.mjs";
import {
  decide,
  diffFiles,
  findings,
  openBlockers,
  priorVerdict,
  railAnswer,
  railHits,
  readVerdict,
  reusableVerdict,
  verdictMarker,
} from "./rails.mjs";

const diff = (file, ...lines) =>
  [`diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, "@@ -1,2 +1,2 @@", ...lines].join("\n");

test("diffFiles lists each file with its added and removed lines, not the file headers", () => {
  const d = `${diff("a.ts", "-old", "+new", " same")}\n${diff("b.ts", "+x")}`;
  assert.deepEqual(diffFiles(d), [
    { file: "a.ts", changed: ["old", "new"] },
    { file: "b.ts", changed: ["x"] },
  ]);
});

test("every rail the owner named counts, wherever in it the change is", () => {
  for (const file of [
    "tools/hooks/bash-guard.mjs",
    "tools/gates/gate.mjs",
    "tools/git-hooks/pre-commit",
    ".github/workflows/ci.yml",
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".github/CODEOWNERS",
    "CODEOWNERS",
    "tools/gemini-audit.mjs",
    "tools/gemini/rails.mjs",
    "GEMINI.md",
    "package.json",
  ])
    assert.equal(railHits(diff(file, "+x")).length, 1, file);
});

test("ordinary code, docs, skills' prose, issue templates and a package's own package.json are not rails", () => {
  for (const file of [
    "packages/engine/src/apply.ts",
    "CLAUDE.md",
    "docs/architecture.md",
    ".github/ISSUE_TEMPLATE/task.yml",
    "tools/sprint/rules.mjs",
    ".claude/skills/night-shift/SKILL.md",
    "packages/app/package.json",
  ])
    assert.deepEqual(railHits(diff(file, "+Run the reviewer again.")), [], file);
});

test("a skill or agent line that wires a hook or a tool limit is a rail change", () => {
  assert.equal(railHits(diff(".claude/skills/night-shift/SKILL.md", '-    - matcher: "Bash"')).length, 1);
  assert.equal(railHits(diff(".claude/agents/reviewer.md", "+disallowedTools: Edit")).length, 1);
  assert.equal(
    railHits(
      diff(".claude/agents/implementer.md", '-          command: node "$CLAUDE_PROJECT_DIR/tools/hooks/file-lock.mjs"'),
    ).length,
    1,
  );
});

test("findings reads blockers and notes, numbered, bulleted or bold, and ignores other lines", () => {
  const f = findings(
    [
      "Here is what I found.",
      "1. [blocker] packages/x.ts:3 leaks the seed - hard rule 5",
      "- **[note]** tests/y.ts:9 no tie case",
      "[minor] z.ts:1 naming",
      "No findings.",
    ].join("\n"),
  );
  assert.deepEqual(f.blockers, ["packages/x.ts:3 leaks the seed - hard rule 5"]);
  assert.deepEqual(f.notes, ["tests/y.ts:9 no tie case", "z.ts:1 naming"]);
  assert.deepEqual(findings("No findings."), { blockers: [], notes: [] });
});

test("railAnswer reads the first LOOSENS line, with or without bold, and the reason after it", () => {
  assert.deepEqual(railAnswer("**LOOSENS: yes**\nIt removes the e2e step from the gate job."), {
    loosens: true,
    reason: "It removes the e2e step from the gate job.",
  });
  assert.equal(railAnswer("LOOSENS: no\nOnly adds a job.").loosens, false);
  assert.equal(railAnswer("loosens: No").reason, "no reason given");
  assert.equal(railAnswer("I think it is fine.").loosens, null);
});

const ok = (response) => ({ ok: true, response });
const failed = { ok: false, error: "no model answered" };
const hits = [{ file: ".github/workflows/ci.yml", what: ".github workflows" }];

test("no blocker and no rail: merge, with the notes passed on and holding nothing (P3)", () => {
  const v = decide({ review: ok("[note] a.ts:1 a risk") });
  assert.equal(v.verdict, "merge");
  assert.deepEqual(v.notes, ["a.ts:1 a risk"]);
});

test("an agy blocker is a fix pass, like a reviewer blocker (P3)", () => {
  const v = decide({ review: ok("[blocker] a.ts:1 wrong\n[note] b.ts:2 risk") });
  assert.equal(v.verdict, "fix");
  assert.deepEqual(v.blockers, ["a.ts:1 wrong"]);
});

test("a rail change: loosened holds for the owner, not loosened merges, unclear holds (P4)", () => {
  const review = ok("No findings.");
  const yes = decide({ review, rail: ok("LOOSENS: yes\nDrops the test-count step."), hits });
  assert.equal(yes.verdict, "hold");
  assert.match(yes.why, /Drops the test-count step/);
  assert.equal(decide({ review, rail: ok("LOOSENS: no\nAdds a job."), hits }).verdict, "merge");
  assert.equal(decide({ review, rail: ok("Looks fine to me."), hits }).verdict, "hold");
});

test("a loosened rail holds even when the review also found a blocker; the blockers go with it", () => {
  const v = decide({ review: ok("[blocker] a.ts:1 wrong"), rail: ok("LOOSENS: yes\nx"), hits });
  assert.equal(v.verdict, "hold");
  assert.deepEqual(v.blockers, ["a.ts:1 wrong"]);
});

test("an audit that could not run retries by itself: it never merges unaudited or waits for the owner (P2)", () => {
  const rail = decide({ review: ok("No findings."), rail: failed, hits });
  assert.equal(rail.verdict, "retry");
  assert.match(rail.why, /\.github\/workflows\/ci\.yml/);
  const delta = decide({ review: failed, onRail: true });
  assert.equal(delta.verdict, "retry", "a rail pull request whose delta touches no rail");
  assert.match(delta.why, /could not run \(no model answered\)/);
  assert.equal(decide({ review: failed, rail: ok("LOOSENS: no\nAdds a job."), hits }).verdict, "retry");
  assert.equal(decide({ review: failed, rail: ok("LOOSENS: yes\nDrops a job."), hits }).verdict, "hold");
});

test("off the rails an audit that could not run is a second review, with the reason: never a merge or a retry", () => {
  const v = decide({ review: failed });
  assert.deepEqual([v.verdict, v.blockers, v.notes], ["second-review", [], []]);
  assert.match(v.why, /could not answer \(no model answered\)/);
});

// Owner, 21 and 22 Dec 2026: the rail audit asks Helium, then the older fast models, then agy's Opus. Gemini's deep
// models are never asked (19 Nov 2026, "extremely limited usage"). With all of them out, no model answered: the audit
// is retried.
const RAIL_MODELS = reviewModels(() => ({ error: { code: "ENOENT" } }), "rail").models;
const [HELIUM, HYDROGEN, FLASH, OPUS] = RAIL_MODELS;

test("a rail audit asks Gemini's fast models, then Opus, never Sonnet or a deep Gemini model; none available retries", () => {
  assert.deepEqual(RAIL_MODELS, [
    "gemini-helium-high",
    "gemini-4-hydrogen-high",
    "gemini-3.8-flash-high",
    "claude-opus-5-5-high",
  ]);
  assert.ok(!RAIL_MODELS.some((model) => /sonnet|argon|carbon|neon/.test(model)));
  const asked = [];
  const outOfUsage = (model) => {
    asked.push(model);
    throw new Error("You have exhausted your individual quota. Resets in 2h0m0s");
  };
  const store = { outUntil: () => null, markOut: () => {} };
  assert.throws(() => askFirstAvailable(RAIL_MODELS, outOfUsage, store, () => 0), /^Error: no model answered/);
  assert.deepEqual(asked, [HELIUM, HYDROGEN, FLASH, OPUS]);
  const error = "no model answered: all of them are out of usage";
  assert.equal(decide({ review: ok("No findings."), rail: { ok: false, error }, hits }).verdict, "retry");
});

test("a rail audit doesn't wait on any one model: Opus answers when Gemini's are out of usage", () => {
  const asked = [];
  const ask = (model) => {
    asked.push(model);
    if (model === OPUS) return "LOOSENS: no\nAdds a job.";
    throw new Error("You have exhausted your individual quota. Resets in 2h0m0s");
  };
  const store = { outUntil: () => null, markOut: () => {} };
  const answer = askFirstAvailable(RAIL_MODELS, ask, store, () => 0);
  assert.equal(answer.model, OPUS);
  assert.deepEqual(asked, [HELIUM, HYDROGEN, FLASH, OPUS]);
  assert.deepEqual(
    answer.passed.map((p) => p.model),
    [HELIUM, HYDROGEN, FLASH],
  );
  assert.equal(railAnswer(answer.response).loosens, false);
});

// An audit verdict comment by `login` for commit `sha`.
const verdictComment = (login, v, sha = "abc", authorAssociation = "COLLABORATOR") => ({
  author: { login },
  authorAssociation,
  body: verdictMarker({ sha, ...v }),
});

test("only a verdict the audit's own account posted for this commit, and not a retry, is reused", () => {
  const c = verdictComment;
  const merge = { verdict: "merge", why: "x" };
  assert.deepEqual(reusableVerdict([c("greenbeanbot", merge)], "abc", "greenbeanbot"), { sha: "abc", ...merge });
  assert.deepEqual(reusableVerdict([c("AsteveGreen", merge)], "abc", "astevegreen"), { sha: "abc", ...merge });
  assert.equal(reusableVerdict([c("someone", merge)], "abc", "greenbeanbot"), null, "another author's marker");
  assert.equal(reusableVerdict([c("greenbeanbot", merge)], "abc", ""), null, "no login, no trust");
  assert.equal(reusableVerdict([c("greenbeanbot", merge, "old")], "abc", "greenbeanbot"), null, "another commit");
  assert.equal(reusableVerdict([c("greenbeanbot", { verdict: "retry" })], "abc", "greenbeanbot"), null);
  const later = [c("greenbeanbot", merge), c("someone", { verdict: "merge" }), c("greenbeanbot", { verdict: "fix" })];
  assert.equal(reusableVerdict(later, "abc", "greenbeanbot").verdict, "fix", "the newest of its own");
});

test("a marker in the audit account's comment that is not the owner's, a collaborator's or the App's is not reused", () => {
  const c = (login, authorAssociation) => ({
    author: { login },
    authorAssociation,
    body: verdictMarker({ sha: "abc", verdict: "merge" }),
  });
  assert.equal(reusableVerdict([c("greenbeanbot", "NONE")], "abc", "greenbeanbot"), null, "a stranger on the name");
  assert.equal(reusableVerdict([c("greenbeanbot", undefined)], "abc", "greenbeanbot"), null, "no association");
  assert.equal(reusableVerdict([c("greenbeanbot", "OWNER")], "abc", "greenbeanbot")?.verdict, "merge");
  assert.equal(
    reusableVerdict([c("greenbean-agent[bot]", "NONE")], "abc", "greenbean-agent[bot]")?.verdict,
    "merge",
    "the App",
  );
});

test("the audit's GitHub trust files are rails", () => {
  for (const f of ["tools/github-rest.mjs", "tools/github-trust.mjs"])
    assert.equal(railHits(diff(f, "+x")).length, 1, f);
  assert.deepEqual(railHits(diff("tools/github-other.mjs", "+x")), []);
});

test("the verdict marker round-trips, even with --> inside a finding", () => {
  const v = { sha: "abc", verdict: "fix", blockers: ["a --> b"] };
  const body = `<!-- gemini-audit -->\n${verdictMarker(v)}\ntext`;
  assert.deepEqual(readVerdict(body), v);
  assert.equal(readVerdict("<!-- gemini-audit -->\nold audit, no verdict"), null);
});

test("renaming or copying a rail out of its folder is a rail change: the old path counts too", () => {
  const rename = (from, to) =>
    [`diff --git a/${from} b/${to}`, "similarity index 100%", `rename from ${from}`, `rename to ${to}`].join("\n");
  assert.deepEqual(railHits(rename("tools/git-hooks/pre-push", "docs/pre-push")), [
    { file: "tools/git-hooks/pre-push", what: "tools/git-hooks" },
  ]);
  assert.deepEqual(diffFiles(rename("tools/git-hooks/pre-push", "docs/pre-push")), [
    { file: "docs/pre-push", from: "tools/git-hooks/pre-push", changed: [] },
  ]);
  const copy = rename("docs/x.md", ".github/workflows/x.yml").replaceAll("rename", "copy");
  assert.equal(railHits(copy).length, 1, "a copy into a rail");
  assert.deepEqual(railHits(rename("docs/a.md", "docs/b.md")), []);
  assert.equal(
    railHits(rename(".claude/agents/implementer.md", "docs/implementer.md")).length,
    1,
    "an agent moved out",
  );
  assert.deepEqual(
    railHits(rename(".claude/agents/a.md", ".claude/agents/b.md")),
    [],
    "renamed in place, no wiring line",
  );
  const edited = diff("tools/hooks/gate.mjs", "+x").replace(" b/tools/hooks/", " b/docs/");
  assert.equal(railHits(edited).length, 1, "the a/ path of the header alone");
});

test("a rail renamed out of its folder counts when git quotes the paths", () => {
  const [from, to] = ["tools/git-hooks/\\303\\251", "docs/\\303\\251"];
  const moved = [`diff --git "a/${from}" "b/${to}"`, `rename from "${from}"`, `rename to "${to}"`].join("\n");
  assert.deepEqual(diffFiles(moved), [{ file: to, from, changed: [] }]);
  assert.deepEqual(railHits(moved), [{ file: from, what: "tools/git-hooks" }]);
});

test("railAnswer's reason stops where the one call's findings start", () => {
  const answer = railAnswer("LOOSENS: no\nIt adds a job.\n**Findings:**\n[blocker] a.ts:1 wrong");
  assert.deepEqual(answer, { loosens: false, reason: "It adds a job." });
});

// --- priorVerdict: what a new commit's review may build on ---------------------------------------------------------

const said = (login, v) => ({ author: { login }, body: verdictMarker({ blockers: [], notes: [], ...v }) });
const WHERE = { repo: "astevegreen/terminal-dusk", pr: 7 };
const line = (sha, verdict, extra = {}) => ({ ...WHERE, sha, verdict, ...extra });

test("priorVerdict is the newest own verdict on another commit, only when the ledger recorded it", () => {
  const comments = [said("me", { sha: "a1", verdict: "merge" }), said("me", { sha: "b2", verdict: "fix" })];
  assert.equal(priorVerdict(comments, "head", "me", [line("a1", "merge"), line("b2", "fix")], WHERE).sha, "b2");
  assert.equal(priorVerdict(comments, "head", "me", [line("a1", "merge")], WHERE), null, "b2 is not in the ledger");
  assert.equal(priorVerdict(comments, "head", "me", [line("b2", "merge")], WHERE), null, "another verdict");
  assert.equal(priorVerdict(comments, "head", "me", [{ ...line("b2", "fix"), pr: 8 }], WHERE), null, "another pr");
  assert.equal(priorVerdict(comments, "head", "other", [line("b2", "fix")], WHERE), null, "not this account");
  assert.equal(priorVerdict(comments, "head", null, [line("b2", "fix")], WHERE), null);
});

test("priorVerdict passes over retries, second reviews and skips, and builds a carried merge on the commit agy read", () => {
  const comments = [
    said("me", { sha: "a1", verdict: "merge" }),
    said("me", { sha: "b2", verdict: "merge", from: "a1" }),
    said("me", { sha: "c3", verdict: "retry" }),
    said("me", { sha: "d4", verdict: "merge", skipped: true }),
    said("me", { sha: "e5", verdict: "second-review" }),
  ];
  const ledger = [line("a1", "merge"), line("b2", "merge", { from: "a1" }), line("e5", "second-review")];
  const v = priorVerdict(comments, "head", "me", ledger, WHERE);
  assert.deepEqual([v.sha, v.verdict], ["a1", "merge"]);
  assert.equal(priorVerdict(comments, "b2", "me", ledger, WHERE).sha, "a1", "never the head itself");
});

test("agy's open blockers are its newest answer's, a fix or a hold, and none after a merge", () => {
  const fix = said("me", { sha: "a1", verdict: "fix", blockers: ["one"] });
  const hold = said("me", { sha: "b2", verdict: "hold", blockers: ["two"] });
  assert.deepEqual(openBlockers([fix], "me"), ["one"]);
  assert.deepEqual(openBlockers([fix, hold], "me"), ["two"]);
  assert.deepEqual(openBlockers([fix, said("me", { sha: "c3", verdict: "merge" })], "me"), []);
  assert.deepEqual(openBlockers([], "me"), []);
});

test("agy's open blockers outlast answers agy never gave, and nobody else's comment sets or clears them", () => {
  const fix = said("me", { sha: "a1", verdict: "fix", blockers: ["one"] });
  const unread = [
    said("me", { sha: "b2", verdict: "retry" }),
    said("me", { sha: "c3", verdict: "second-review" }),
    said("me", { sha: "d4", verdict: "merge", skipped: true }),
    said("other", { sha: "e5", verdict: "merge" }),
  ];
  assert.deepEqual(openBlockers([fix, ...unread], "me"), ["one"]);
  assert.deepEqual(openBlockers([said("other", { sha: "a1", verdict: "fix", blockers: ["x"] })], "me"), []);
  assert.deepEqual(openBlockers([fix], null), []);
});

test("the agents' App's verdict is its own under its REST and gh spellings, and nobody else's", () => {
  const c = verdictComment;
  const merge = { verdict: "merge", why: "x" };
  // gh auth status and the REST API name the App greenbean-agent[bot].
  for (const login of ["greenbean-agent[bot]", "app/greenbean-agent", "Greenbean-Agent[bot]"])
    assert.deepEqual(
      reusableVerdict([c(login, merge)], "abc", "greenbean-agent[bot]"),
      { sha: "abc", ...merge },
      login,
    );
  // The plain form is a person's login shape, and REST never names the App so: a person holding it is not the App.
  for (const login of ["greenbean-agent", "astevegreen", "greenbeanbot", "greenbean-agent-x", "stranger"])
    assert.equal(reusableVerdict([c(login, merge)], "abc", "greenbean-agent[bot]"), null, login);
  assert.equal(reusableVerdict([c("greenbean-agent[bot]", merge)], "abc", "astevegreen"), null, "the owner's run");
});
