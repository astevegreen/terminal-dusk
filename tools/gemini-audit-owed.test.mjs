// `owed <n...>`: the merged pull requests whose agy audit is owed, audited in one agy call. gh, agy and the comment
// are stood in for (gemini-audit.fake.mjs), so no test calls agy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { report } from "./gemini-audit.mjs";
import { auditOwed, sectionOf } from "./gemini/owed.mjs";
import { ME, MERGE_SHA, SHA, diffOf, fake } from "./gemini-audit.fake.mjs";
import { readVerdict, reusableVerdict, verdictMarker } from "./gemini/rails.mjs";
import { NO_API } from "./gemini/gemini-api.mjs";

const RAIL = ".github/workflows/ci.yml";
const app = diffOf("packages/app/src/x.ts");
const rail = diffOf(RAIL);

// Pull requests 7 and 8, each with its own diff; agy's one answer to the owed-audit prompt.
function owed(answer, { diffs = { 7: app, 8: rail }, comments, commentsOf, merged, ...options } = {}) {
  const { io, calls } = fake({ answers: { "owed-audit": answer }, comments, commentsOf, merged });
  const gh = io.gh;
  io.gh = (...args) => (args[0] === "pr" && args[1] === "diff" ? diffs[args[2]] : gh(...args));
  io.report = report;
  const ledger = [];
  io.ledger = { read: () => [], append: (line) => ledger.push(line) };
  return { io, calls, ledger, run: (numbers = ["7", "8"], opts = options) => auditOwed(numbers, io, opts) };
}

const SECTIONS = [
  "## #7",
  "[note] a small thing",
  "## #8",
  "LOOSENS: no",
  "The change adds a job.",
  "Findings:",
  "[blocker] the new job is never required",
].join("\n");

test("owed audits every number in one agy call and posts each pull request its own section and verdict", () => {
  const { run, calls } = owed(SECTIONS);
  const results = run();
  assert.equal(calls.ask.length, 1, "one agy call for both");
  assert.deepEqual(
    results.map((r) => [r.pr, r.verdict]),
    [
      [7, "merge"],
      [8, "fix"],
    ],
  );
  assert.deepEqual(
    calls.post.map((p) => [p.kind, p.n]),
    [
      ["pr", 7],
      ["pr", 8],
    ],
  );
  assert.match(calls.post[0].body, /a small thing/);
  assert.doesNotMatch(calls.post[0].body, /never required/, "a pull request's comment holds its own section only");
  assert.match(calls.post[1].body, /never required/);
  assert.match(calls.post[1].body, /\*\*Verdict: fix\*\*/);
});

test("the material holds every pull request's diff, and names the rail files of those that touch one", () => {
  const { run, calls } = owed(SECTIONS);
  run();
  const { material } = calls.ask[0];
  assert.match(material, /# Pull request #7/);
  assert.match(material, /# Pull request #8/);
  assert.match(material, /packages\/app\/src\/x\.ts/);
  assert.match(material, /Touches a rail: \.github\/workflows\/ci\.yml/);
  assert.equal((material.match(/Touches a rail/g) ?? []).length, 1);
});

test("a rail among them makes the call a rail one, kept off the Gemini API", () => {
  const { run, calls } = owed(SECTIONS);
  run();
  assert.equal(calls.ask[0].opts.order, "rail");
  assert.equal(calls.ask[0].opts.api, NO_API);
});

test("with no rail among them the call has no rail options", () => {
  const { run, calls } = owed("## #7\nNo findings.\n## #8\nNo findings.", { diffs: { 7: app, 8: app } });
  run();
  assert.deepEqual(calls.ask[0].opts, {}, "the fake default for no options");
});

test("a rail pull request whose section says LOOSENS: yes is held, whatever the others get", () => {
  const { run } = owed("## #7\nNo findings.\n## #8\nLOOSENS: yes\nIt drops the check job.\nFindings:\n");
  const results = run();
  assert.deepEqual(
    results.map((r) => r.verdict),
    ["merge", "hold"],
  );
});

test("a pull request agy left out of its answer is retried, and the others keep their verdicts", () => {
  const { run } = owed("## #7\nNo findings.");
  const results = run();
  assert.equal(results[0].verdict, "merge");
  assert.equal(results[1].verdict, "retry");
  assert.match(results[1].why, /no section for #8/);
});

test("when agy cannot answer, every pull request is told so and none is merged on it", () => {
  const { run, calls } = owed(new Error("no model answered: quota"));
  const results = run();
  assert.deepEqual(
    results.map((r) => r.verdict),
    ["retry", "retry"],
  );
  assert.match(calls.post[0].body, /\nGemini audit skipped: no model answered: quota/);
});

test("one agy call, one ledger line per pull request, each with its own verdict, and the call's cost once", () => {
  const { run, ledger } = owed(SECTIONS);
  run();
  assert.deepEqual(
    ledger.map((l) => [l.pr, l.mode, l.verdict, l.sha]),
    [
      [7, "owed", "merge", SHA],
      [8, "owed", "fix", SHA],
    ],
  );
  assert.equal(ledger[1].seconds, 0, "the second line does not count the call's seconds again");
  assert.equal(ledger[1].tokens, null);
});

test("each comment carries a verdict marker for the pull request's head commit, so `pr <n>` reuses it", () => {
  const { run, calls } = owed(SECTIONS);
  run();
  const v = readVerdict(calls.post[0].body);
  assert.equal(v.sha, SHA);
  assert.equal(v.owedAt, MERGE_SHA);
  assert.equal(v.verdict, "merge");
  assert.equal(readVerdict(calls.post[1].body).verdict, "fix");
  const asComment = (body) => ({ author: { login: ME }, authorAssociation: "OWNER", body });
  assert.equal(reusableVerdict([asComment(calls.post[0].body)], SHA, ME)?.verdict, "merge");
});

test("a pull request that is not merged is refused before agy sees anything", () => {
  const { run, calls } = owed(SECTIONS, { merged: false });
  assert.throws(() => run(), /#7 is not merged/);
  assert.equal(calls.ask.length, 0);
});

test("a pull request with an owed audit at its merge commit is skipped; a retry or another commit is not", () => {
  const comment = (v) => ({ author: { login: ME }, authorAssociation: "OWNER", body: verdictMarker(v) });
  const done = { sha: SHA, owedAt: MERGE_SHA, verdict: "merge" };
  const { run, calls, ledger } = owed("## #8\nLOOSENS: no\nFindings:\n", { comments: [comment(done)] });
  const results = run();
  assert.equal(calls.ask.length, 1);
  assert.doesNotMatch(calls.ask[0].material, /# Pull request #7/);
  assert.match(calls.ask[0].material, /# Pull request #8/);
  assert.deepEqual(
    results.map((r) => [r.pr, r.verdict, r.skipped ?? false]),
    [
      [7, "merge", true],
      [8, "merge", false],
    ],
  );
  assert.deepEqual(
    calls.post.map((p) => p.n),
    [8],
  );
  assert.deepEqual(
    ledger.map((l) => l.pr),
    [8],
  );
  for (const old of [
    { ...done, verdict: "retry" },
    { ...done, owedAt: "other" },
  ]) {
    const again = owed(SECTIONS, { comments: [comment(old)] });
    again.run();
    assert.equal(again.calls.post.length, 2, JSON.stringify(old));
  }
  const strangers = owed(SECTIONS, {
    comments: [{ author: { login: "someone" }, authorAssociation: "NONE", body: verdictMarker(done) }],
  });
  strangers.run();
  assert.equal(strangers.calls.post.length, 2, "a marker pasted by someone else is ignored");
});

test("when every pull request is already audited nothing is asked, posted or recorded", () => {
  const c = () => ({
    author: { login: ME },
    authorAssociation: "OWNER",
    body: verdictMarker({ sha: SHA, owedAt: MERGE_SHA, verdict: "merge" }),
  });
  const { run, calls, ledger } = owed(SECTIONS, { comments: [c()], commentsOf: { 8: [c()] } });
  const results = run();
  assert.equal(results.length, 2);
  assert.deepEqual([calls.ask.length, calls.post.length, ledger.length], [0, 0, 0]);
});

test("a dry run records nothing in the ledger", () => {
  const { run, ledger } = owed(SECTIONS);
  run(["7", "8"], { dry: true });
  assert.deepEqual(ledger, []);
});

test("the owner's words reach the material of a single pull request", () => {
  const { run, calls } = owed("## #8\nLOOSENS: no", { diffs: { 8: rail } });
  run(["8"], { asked: "loosen the job" });
  assert.match(calls.ask[0].material, /loosen the job/);
});

test("--asked words go with one pull request: more than one, or only blanks, is refused before agy", () => {
  const { run, calls } = owed(SECTIONS);
  assert.throws(() => run(["7", "8"], { asked: "loosen the job" }), /--asked goes with one pull request/);
  assert.throws(() => run(["7", "7"], { asked: " " }), /--asked needs the owner's words/);
  assert.equal(run(["7", "7"], { asked: "loosen the job" }).length, 1, "the same number twice is one pull request");
  assert.equal(calls.ask.length, 1);
});

test("`owed 7 --asked` with no words fails before any gh or agy call, as `pr` does", () => {
  const script = path.join(import.meta.dirname, "gemini-audit.mjs");
  const r = spawnSync(process.execPath, [script, "owed", "7", "--asked"], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /usage:/);
});

test("owed needs pull request numbers, and refuses a fork's before agy sees anything", () => {
  const { run, calls } = owed(SECTIONS);
  for (const numbers of [[], ["abc"], ["7", "x"]]) assert.throws(() => run(numbers), /owed needs pull request numbers/);
  const forked = fake({ fork: true });
  assert.throws(() => auditOwed(["7"], forked.io), /from a fork/);
  assert.equal(calls.ask.length + forked.calls.ask.length, 0);
});

test("a number given twice is audited once", () => {
  const { run, calls } = owed(SECTIONS);
  assert.equal(run(["7", "7", "8"]).length, 2);
  assert.equal(calls.post.length, 2);
});

test("a pull request's section stops at the next heading, and a missing one is undefined", () => {
  assert.equal(sectionOf(SECTIONS, 7), "## #7\n[note] a small thing");
  assert.match(sectionOf(SECTIONS, 8), /^## #8\nLOOSENS: no/);
  assert.equal(sectionOf(SECTIONS, 9), undefined);
  assert.equal(sectionOf("## #77\nx", 7), undefined, "#77 is not #7");
});

test("the usage names the owed mode, and owed without numbers fails before any gh or agy call", () => {
  const script = path.join(import.meta.dirname, "gemini-audit.mjs");
  const r = spawnSync(process.execPath, [script, "owed"], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /owed needs pull request numbers/);
  const usage = spawnSync(process.execPath, [script], { encoding: "utf8", windowsHide: true });
  assert.match(usage.stderr, /owed <n\.\.\.>/);
});
