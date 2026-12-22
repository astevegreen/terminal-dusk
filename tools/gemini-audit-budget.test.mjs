// auditPr's quota savings (owner, 28 Nov and 22 Dec 2026), with gh, agy, its gauge, the comment, the login and the
// ledger stood in for: which changes agy reads, when a second reviewer reads instead, when an earlier verdict carries over or only the delta is read, and the ledger line of each review.
import { test } from "node:test";
import assert from "node:assert/strict";
import { REPO as REPO_NAME, auditPr } from "./gemini-audit.mjs";
import { ME, SHA, diffOf, fake } from "./gemini-audit.fake.mjs";
import { NO_API } from "./gemini/gemini-api.mjs";
import { readVerdict, verdictMarker } from "./gemini/rails.mjs";

const marked = (login, v, sha = SHA) => ({
  author: { login },
  body: `<!-- gemini-audit -->
${verdictMarker({ sha, blockers: [], notes: [], why: "x", ...v })}
`,
});

const recorded = (sha, verdict, extra = {}) => ({ repo: REPO_NAME, pr: 7, sha, verdict, mode: "full", ...extra });

test("an ordinary change, or Dependabot's, merges without a call, with a comment saying why, and a ledger line", () => {
  for (const [opts, why] of [
    [{ author: "dependabot[bot]", diff: diffOf("pnpm-lock.yaml", 400) }, /Dependabot update/],
    [{ diff: diffOf("docs/follow-ups.md", 200) }, /no high-risk path or rail/],
    [{ diff: diffOf("packages/app/src/x.ts", 5000) }, /no high-risk path or rail/],
    [{ diff: diffOf("CLAUDE.md", 40) }, /no high-risk path or rail/],
  ]) {
    const { io, calls } = fake(opts);
    const r = auditPr(7, io);
    assert.equal(r.verdict, "merge");
    assert.equal(r.skipped, true);
    assert.deepEqual([calls.ask.length, calls.gauge], [0, 0]);
    assert.match(calls.post[0].body, why);
    assert.match(calls.post[0].body, /the reviewer, CI and Sonar still decide/);
    assert.equal(readVerdict(calls.post[0].body).skipped, true);
    assert.deepEqual(
      [calls.ledger[0].mode, calls.ledger[0].verdict, calls.ledger[0].repo],
      ["skip", "merge", REPO_NAME],
    );
  }
});

test("a change of any size on a high-risk path or a rail is reviewed", () => {
  for (const [file, lines] of [
    ["packages/engine/src/a.ts", 2],
    ["tools/git-hooks/pre-push", 2],
  ]) {
    const { io, calls } = fake({ diff: diffOf(file, lines) });
    auditPr(7, io);
    assert.equal(calls.ask.length, 1, file);
  }
});

// Owner, 22 Dec 2026: "High-risk code while over 40% of the Gemini week is left (below that, a second fresh Opus 5.6
// review instead); rails always".
test("a high-risk change asks agy above 40% of the week, and gets a second review at 40% or below", () => {
  for (const [gauge, asks] of [
    [0.41, 1],
    [0.4, 0],
    [0, 0],
    [null, 1],
  ]) {
    const { io, calls } = fake({ gauge });
    const r = auditPr(7, io);
    assert.deepEqual([calls.gauge, calls.ask.length], [1, asks], String(gauge));
    assert.equal(r.verdict, asks ? "merge" : "second-review", String(gauge));
  }
  const { io, calls } = fake({ gauge: 0.399 });
  auditPr(7, io);
  assert.match(calls.post[0].body, /\*\*Verdict: second-review\*\*: agy was not asked: 39% of the week's Gemini usage/);
  assert.equal(readVerdict(calls.post[0].body).verdict, "second-review");
  assert.deepEqual([calls.ledger[0].mode, calls.ledger[0].verdict], ["gauge", "second-review"]);
});

test("a high-risk change agy can't answer on gets a second review, whatever the gauge said", () => {
  for (const gauge of [0.9, null]) {
    const { io, calls } = fake({ gauge, answers: { "pr-audit": new Error("no model answered: out of usage") } });
    const r = auditPr(7, io);
    assert.equal(r.verdict, "second-review");
    assert.match(r.why, /no model answered: out of usage/);
    assert.match(calls.post[0].body, /\*\*Verdict: second-review\*\*/);
  }
});

test("an ordinary change agy once stopped follows the gauge like a high-risk one", () => {
  const { io, calls } = fake({
    diff: diffOf("packages/app/src/x.ts"),
    comments: [marked(ME, { verdict: "fix" }, "aaa111")],
    gauge: 0.2,
  });
  assert.equal(auditPr(7, io).verdict, "second-review");
  assert.equal(calls.ask.length, 0);
});

const RAIL = "tools/git-hooks/pre-push";

test("a rail never reads the gauge, and waits (retry) when agy can't answer: never a second review", () => {
  const { io, calls } = fake({ diff: diffOf(RAIL), gauge: 0, answers: { "pr-audit": "LOOSENS: no\nFindings:" } });
  assert.equal(auditPr(7, io).verdict, "merge");
  assert.deepEqual([calls.gauge, calls.ask.length], [0, 1]);
  const out = fake({ diff: diffOf(RAIL), gauge: 0, answers: { "pr-audit": new Error("no model answered") } });
  assert.equal(auditPr(7, out.io).verdict, "retry");
});

test("a rail pull request's delta off the rails keeps the rail's rules: no gauge, the rail order, and retry", () => {
  const options = (answer) => ({
    diff: diffOf(RAIL) + diffOf("packages/host/src/x.ts"),
    comments: [marked(ME, { verdict: "fix" }, "aaa111")],
    ledger: [recorded("aaa111", "fix")],
    compare: { aaa111: { diff: diffOf("packages/host/src/x.ts", 4) } },
    gauge: 0,
    answers: { "pr-audit": answer },
  });
  const { io, calls } = fake(options("No findings."));
  assert.equal(auditPr(7, io).verdict, "merge");
  assert.equal(calls.gauge, 0);
  assert.deepEqual(calls.ask[0].opts, { order: "rail", api: NO_API }, "nor does it go to the Gemini API");
  assert.equal(calls.ledger.at(-1).mode, "delta");
  assert.equal(auditPr(7, fake(options(new Error("no model answered"))).io).verdict, "retry");
});

test("a second-review verdict is reused on its commit, and never built on after the next push", () => {
  const second = marked(ME, { verdict: "second-review" });
  const same = fake({ comments: [second] });
  assert.deepEqual([auditPr(7, same.io).reused, same.calls.ask.length], [true, 0]);
  const next = fake({
    comments: [marked(ME, { verdict: "second-review" }, "aaa111")],
    ledger: [recorded("aaa111", "second-review", { mode: "gauge" })],
    compare: { aaa111: { diff: diffOf("packages/app/src/x.ts", 2) } },
  });
  auditPr(7, next.io);
  assert.equal(next.calls.ledger.at(-1).mode, "full");
});

test("every review writes one ledger line with its mode, depth, model, seconds, tokens and verdict", () => {
  const { io, calls } = fake({ answers: { "pr-audit": "[blocker] a.ts:1 wrong" } });
  io.ask = (prompt, material, what, opts) => {
    calls.ask.push({ prompt, opts, material });
    return {
      model: "gemini-4-hydrogen-high",
      response: "[blocker] a.ts:1 wrong",
      passed: [{ model: "claude-opus-5-5-high" }],
      seconds: 41.5,
      tokens: 21353,
      depth: "standard",
      why: "x",
    };
  };
  auditPr(7, io);
  assert.deepEqual(calls.ledger, [
    {
      repo: REPO_NAME,
      pr: 7,
      sha: SHA,
      mode: "full",
      depth: "standard",
      model: "gemini-4-hydrogen-high",
      passed: ["claude-opus-5-5-high"],
      seconds: 41.5,
      tokens: 21353,
      verdict: "fix",
    },
  ]);
});

test("a pull request agy once stopped is read again, even when a fix push leaves it small or docs-only", () => {
  for (const [verdict, diff] of [
    ["fix", diffOf("packages/app/src/x.ts", 10)],
    ["hold", diffOf("docs/follow-ups.md", 200)],
  ]) {
    const { io, calls } = fake({ diff, comments: [marked(ME, { verdict }, "aaa111")] });
    auditPr(7, io);
    assert.equal(calls.ask.length, 1, verdict);
    assert.notEqual(calls.ledger.at(-1).mode, "skip", verdict);
  }
  // Only a fix or hold from the audit's own account stops a pull request: its own merge, retry or skip does not,
  // and a pasted marker from anyone else is ignored.
  for (const comment of [
    marked(ME, { verdict: "merge" }, "aaa111"),
    marked(ME, { verdict: "retry" }, "aaa111"),
    marked(ME, { verdict: "merge", skipped: true }, "aaa111"),
    marked("stranger", { verdict: "fix" }, "aaa111"),
  ]) {
    const { io, calls } = fake({ diff: diffOf("packages/app/src/x.ts", 10), comments: [comment] });
    auditPr(7, io);
    assert.equal(calls.ask.length, 0, comment.author.login);
    assert.equal(calls.ledger.at(-1).mode, "skip");
  }
});

test("a merge the ledger recorded carries over a small delta off the high-risk paths and rails, with no call", () => {
  const { io, calls } = fake({
    comments: [marked(ME, { verdict: "merge" }, "aaa111")],
    ledger: [recorded("aaa111", "merge")],
    compare: { aaa111: { diff: diffOf("packages/app/src/x.ts", 20) } },
  });
  const r = auditPr(7, io);
  assert.equal(r.verdict, "merge");
  assert.equal(r.from, "aaa111");
  assert.equal(calls.ask.length, 0);
  assert.match(calls.post[0].body, /merge on aaa111 carries over: the 20 lines since touch no high-risk path or rail/);
  assert.deepEqual([calls.ledger.at(-1).mode, calls.ledger.at(-1).from], ["carry", "aaa111"]);
});

test("a carried-over merge builds on the commit agy read, so carry-overs never add up past the limit", () => {
  const { io, calls } = fake({
    comments: [marked(ME, { verdict: "merge" }, "aaa111"), marked(ME, { verdict: "merge", from: "aaa111" }, "bbb222")],
    ledger: [recorded("aaa111", "merge"), recorded("bbb222", "merge", { mode: "carry", from: "aaa111" })],
    compare: { aaa111: { diff: diffOf("packages/app/src/x.ts", 60) } },
  });
  auditPr(7, io);
  assert.equal(calls.ask.length, 1);
  assert.match(calls.ask[0].material, /^# Earlier review\n\nagy reviewed this change at aaa111 and said `merge`\./);
  assert.deepEqual(calls.ledger.at(-1).mode, "delta");
});

test("after a fix, or a delta past the limit, agy reads only the delta, told the earlier verdict; on a rail, all of it", () => {
  const { io, calls } = fake({
    comments: [marked(ME, { verdict: "fix", blockers: ["a.ts:1 wrong"] }, "aaa111")],
    ledger: [recorded("aaa111", "fix")],
    compare: { aaa111: { diff: diffOf("packages/app/src/fixed.ts", 4) } },
  });
  const r = auditPr(7, io);
  assert.equal(r.verdict, "merge");
  const { material } = calls.ask[0];
  assert.match(material, /Its blockers:\n- a\.ts:1 wrong\n/);
  assert.match(material, /packages\/app\/src\/fixed\.ts/);
  assert.doesNotMatch(material, /packages\/host\/src\/x\.ts/, "the whole pull request is not sent again");
  assert.match(calls.post[0].body, /changes since aaa111/);
  const rail = fake({
    diff: diffOf("packages/app/src/x.ts") + diffOf("tools/git-hooks/pre-push", 2),
    comments: [marked(ME, { verdict: "merge" }, "aaa111")],
    ledger: [recorded("aaa111", "merge")],
    compare: { aaa111: { diff: diffOf("tools/git-hooks/pre-push", 2) } },
  });
  auditPr(7, rail.io);
  assert.equal(rail.calls.ask[0].opts.also, "rail-audit", "a delta on a rail asks the rail question");
  assert.equal(rail.calls.ledger.at(-1).mode, "full");
});

test("a delta that touches a rail gets the whole pull request, rail question included", () => {
  const { io, calls } = fake({
    diff: diffOf("packages/app/src/x.ts") + diffOf("tools/git-hooks/pre-push", 2),
    comments: [marked(ME, { verdict: "fix" }, "aaa111")],
    ledger: [recorded("aaa111", "fix")],
    compare: { aaa111: { diff: diffOf("tools/git-hooks/pre-push", 2) } },
  });
  auditPr(7, io);
  assert.equal(calls.ask[0].opts.also, "rail-audit");
  assert.deepEqual(calls.ask[0].opts.deepPaths, ["tools/git-hooks/pre-push"]);
  assert.doesNotMatch(calls.ask[0].material, /Earlier review/);
  assert.equal(calls.ledger.at(-1).mode, "full");
});

test("a verdict marker the ledger never recorded is never built on: the whole pull request is reviewed", () => {
  const { io, calls } = fake({
    comments: [marked(ME, { verdict: "merge" }, "aaa111")],
    compare: { aaa111: { diff: diffOf("packages/app/src/x.ts", 2) } },
  });
  auditPr(7, io);
  assert.equal(calls.ask.length, 1);
  assert.doesNotMatch(calls.ask[0].material, /Earlier review/);
  assert.equal(calls.ledger.at(-1).mode, "full");
});

test("a head that merged main in, or no longer follows the earlier commit, gets a full review", () => {
  for (const c of [{ merges: 1 }, { status: "diverged" }]) {
    const { io, calls } = fake({
      comments: [marked(ME, { verdict: "merge" }, "aaa111")],
      ledger: [recorded("aaa111", "merge")],
      compare: { aaa111: { ...c, diff: diffOf("packages/app/src/x.ts", 2) } },
    });
    auditPr(7, io);
    assert.equal(calls.ask.length, 1);
    assert.equal(calls.ledger.at(-1).mode, "full");
  }
});

test("a hold or a skip is never built on", () => {
  for (const [v, line] of [
    [{ verdict: "hold" }, recorded("aaa111", "hold")],
    [{ verdict: "merge", skipped: true }, recorded("aaa111", "merge", { mode: "skip" })],
  ]) {
    const { io, calls } = fake({
      comments: [marked(ME, v, "aaa111")],
      ledger: [line],
      compare: { aaa111: { diff: diffOf("packages/app/src/x.ts", 2) } },
    });
    auditPr(7, io);
    assert.equal(calls.ledger.at(-1).mode, "full", JSON.stringify(v));
  }
});

test("a second review after agy's fix is told agy's blockers, with a low gauge and when agy can't answer", () => {
  for (const options of [{ gauge: 0.2 }, { answers: { "pr-audit": new Error("no model answered") } }]) {
    const { io, calls } = fake({
      comments: [marked(ME, { verdict: "fix", blockers: ["a.ts:1 wrong"] }, "aaa111")],
      ledger: [recorded("aaa111", "fix")],
      compare: { aaa111: { diff: diffOf("packages/host/src/x.ts", 4) } },
      ...options,
    });
    const r = auditPr(7, io);
    assert.equal(r.verdict, "second-review");
    assert.match(r.why, /agy's earlier blockers are fixed: a\.ts:1 wrong/);
    assert.match(calls.post[0].body, /a\.ts:1 wrong/);
  }
});

test("a second review is told agy's blockers when this PC's ledger never recorded them", () => {
  const { io } = fake({
    comments: [marked(ME, { verdict: "fix", blockers: ["a.ts:1 wrong"] }, "aaa111")],
    gauge: 0.2,
  });
  const r = auditPr(7, io);
  assert.equal(r.verdict, "second-review");
  assert.match(r.why, /agy's earlier blockers are fixed: a\.ts:1 wrong/);
});

test("a path git quotes still counts as high-risk or as a rail", () => {
  const quoted = (file) =>
    `diff --git "a/${file}" "b/${file}"\n--- "a/${file}"\n+++ "b/${file}"\n@@ -1 +1 @@\n-a\n+b\n`;
  const deep = fake({ diff: quoted("packages/engine/src/\\303\\251.ts") });
  auditPr(7, deep.io);
  assert.equal(deep.calls.ask.length, 1);
  const rail = fake({ diff: quoted(".github/workflows/\\303\\251.yml") });
  auditPr(7, rail.io);
  assert.deepEqual(rail.calls.ask[0].opts.deepPaths, [".github/workflows/\\303\\251.yml"]);
});
