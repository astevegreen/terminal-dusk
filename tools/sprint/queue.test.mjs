// Tests for `node tools/sprint/queue.mjs`: the command line's one line of JSON, with GitHub's state read and written
// through the REST API. gh is replaced by a stand-in that answers as REST does and records each call
// (rest.fake.mjs); the loading itself is in snapshot.test.mjs, the label moves in moves.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { WHO_AM_I } from "../github-trust.mjs";
import { main } from "./queue.mjs";
import { octoberRepo, restGh, restIssue } from "./rest.fake.mjs";

const FIXTURES = path.join(import.meta.dirname, "fixtures");
const DOC_TEXT = readFileSync(path.join(FIXTURES, "october-sprint.md"), "utf8");
const NOW = new Date("2026-10-21T12:00:00Z");

// repo: octoberRepo's options; the rest are restGh's (login: the account gh is signed in as).
const fakeGh = ({ repo, ...rest } = {}) => restGh({ ...octoberRepo(repo), ...rest });
const run = (argv, { gh, docText = DOC_TEXT, ...more } = {}) =>
  main(argv, { gh, docText, now: NOW, freeMb: 16000, ...more });

test("next loads GitHub's state through REST and prints the lane's next job as one line of JSON", () => {
  const { gh, calls } = fakeGh();
  const r = run(["next", "rules"], { gh });
  assert.equal(r.code, 0);
  assert.deepEqual(JSON.parse(r.out), {
    mode: "merge",
    pr: 104,
    issue: 4,
    branch: "task/4",
    base: "main",
    reason: "checks green, auto-merge not yet on",
  });
  assert.ok(!r.out.includes("\n"));
  assert.ok(
    calls.every((c) => c[0] === "api" || c.join(" ") === WHO_AM_I.join(" ")),
    "no gh issue or gh pr command, which are GraphQL",
  );
});

test("move runs the planned commands in order, labels and comments through REST; --dry-run only prints them", () => {
  const { gh, calls } = fakeGh();
  const r = run(["move", "104", "merging"], { gh });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(calls.slice(-1), [["pr", "merge", "104", "--auto", "--squash"]]);
  const issue = fakeGh();
  const moved = run(["move", "5", "building"], { gh: issue.gh });
  assert.equal(moved.code, 0, moved.out);
  assert.deepEqual(issue.writes, [
    ["api", "--method", "POST", "repos/{owner}/{repo}/issues/5/labels", "-f", "labels[]=in-progress"],
    ["api", "--method", "DELETE", "repos/{owner}/{repo}/issues/5/labels/sprint-ready"],
  ]);
  const dry = fakeGh();
  const d = run(["move", "5", "building", "--dry-run"], { gh: dry.gh });
  assert.equal(JSON.parse(d.out).dryRun, true);
  assert.deepEqual(dry.writes, []);
});

test("move exits 1 with error and do when GitHub refuses auto-merge, as it does in a cloud session", () => {
  const { gh } = fakeGh();
  const cloud = (args) => {
    if (args[1] === "merge") throw new Error("gh pr merge 104: HTTP 403: GitHub GraphQL is not available");
    return gh(args);
  };
  const r = run(["move", "104", "merging"], { gh: cloud });
  assert.equal(r.code, 1, r.out);
  assert.match(JSON.parse(r.out).error, /not set to auto-merge.*HTTP 403/);
  assert.match(JSON.parse(r.out).do, /move 104 merging/);
});

test("a refused move exits 1 with error and do; a failure exits 2 and says to stop and report", () => {
  const refused = run(["move", "5", "merging"], { gh: fakeGh().gh });
  assert.equal(refused.code, 1);
  assert.match(JSON.parse(refused.out).error, /is an issue/);
  const broken = run(["next", "rules"], { gh: fakeGh({ fail: "issues?state=open" }).gh });
  assert.equal(broken.code, 2);
  assert.deepEqual(JSON.parse(broken.out), {
    error: "gh api issues?state=open: HTTP 502",
    do: "Stop and report this error to the owner; don't fall back to the prose rules.",
  });
  assert.equal(run(["next", "everything"], { gh: fakeGh().gh }).code, 2);
  assert.match(JSON.parse(run(["frobnicate"], { gh: fakeGh().gh }).out).error, /^usage:/);
});

test("signed in as the owner, every command that reads comments refuses before reading GitHub", () => {
  for (const argv of [
    ["next", "rules"],
    ["next", "night"],
    ["has-work", "Sprint lane: rules"],
    ["move", "104", "merging"],
    ["digest"],
    ["status"],
    ["night-shift"],
    ["backlog", "rules"],
  ]) {
    const { gh, calls } = fakeGh({ login: "astevegreen" });
    const r = run(argv, { gh });
    assert.equal(r.code, 2, argv.join(" "));
    assert.match(
      JSON.parse(r.out).error,
      /^gh is signed in as astevegreen, the owner, so the queue would read the agents' own comments/,
    );
    assert.deepEqual(calls, [WHO_AM_I], `${argv.join(" ")} asked GitHub nothing else`);
  }
});

test("identity says whether the queue can run as the account gh is signed in as", () => {
  const as = (login) => JSON.parse(run(["identity"], { gh: fakeGh({ login }).gh }).out);
  assert.deepEqual(as("greenbeanbot"), { login: "greenbeanbot", ok: true });
  assert.deepEqual(as("greenbean-agent[bot]"), { login: "greenbean-agent[bot]", ok: true }, "the agents' App");
  assert.deepEqual(as(""), { login: "", ok: false }, "signed in as nobody");
  assert.deepEqual(as("astevegreen"), { login: "astevegreen", ok: false });
  const { gh, calls } = fakeGh({ login: "astevegreen" });
  assert.match(JSON.parse(run(["frobnicate"], { gh }).out).error, /^usage:/, "usage, not a refusal");
  assert.ok(!calls.some((c) => c[0] === "auth"), "a bad command line is not refused for the account");
});

test("env names the computer from docs/sprint.md without asking GitHub, and stops while it's a placeholder", () => {
  const { gh, calls } = fakeGh();
  const named = DOC_TEXT.replace(
    "## Machinery\n",
    "## Machinery\n\n- **Environment:** `env_01Qq41L677xykRpHYXs2FnXL` (the desktop PC)\n",
  );
  assert.deepEqual(JSON.parse(run(["env"], { gh, docText: named }).out), {
    environment_id: "env_01Qq41L677xykRpHYXs2FnXL",
  });
  assert.deepEqual(calls, [], "env reads only the document");
  const placeholder = DOC_TEXT.replace("## Machinery\n", "## Machinery\n\n- **Environment:** `env_…` (at setup)\n");
  for (const docText of [DOC_TEXT, placeholder]) {
    const r = run(["env"], { gh, docText });
    assert.equal(r.code, 2);
    assert.match(JSON.parse(r.out).error, /no environment is on record/);
  }
});

test("the command line answers from a recorded sprint with --fixture and --at", () => {
  const r = spawnSync(
    process.execPath,
    [
      path.join(import.meta.dirname, "queue.mjs"),
      "has-work",
      "TD lane: online",
      "--fixture",
      path.join(FIXTURES, "october.jsonl"),
      "--doc",
      path.join(FIXTURES, "october-sprint.md"),
      "--at",
      "2026-10-22T09:00:00Z",
    ],
    { encoding: "utf8", windowsHide: true },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), {
    start: true,
    reason: "build #253: ready, and nothing it depends on is open",
  });
});

test("status prints the block with the merges since the window opened and the last merge to main", () => {
  const { gh, calls } = fakeGh({
    mergedSince: [
      { number: 90, labels: [{ name: "lane:rules" }] },
      { number: 91, labels: [] },
    ],
    lastMerged: { number: 99, title: "R9: y", pull_request: { merged_at: "2026-10-21T08:00:00Z" } },
    ci: { conclusion: "success", status: "completed" },
  });
  const r = run(["status"], { gh, freeMb: 9000 });
  assert.equal(r.code, 0, r.out);
  const { body } = JSON.parse(r.out);
  assert.match(body, /- rules: 1 ready, 0 building, 0 held, 0 blocked, 1 merged since the window opened/);
  assert.match(body, /Last merge to main: #99 R9: y \(2026-10-21T08:00:00Z\); CI: success/);
  assert.ok(calls.some((c) => c.join(" ").includes("merged:%3E%3D2026-10-21T00:00:00Z")));
  assert.ok(
    calls.every((c) => c[0] === "api" || c[0] === "run" || c[0] === "auth"),
    "no gh issue or gh pr command",
  );
});

test("status --write puts the status block on the sprint log issue named in docs/sprint.md, through REST", () => {
  const { gh, writes } = fakeGh({ issues: [...octoberRepo().issues, restIssue({ number: 300, title: "Sprint log" })] });
  const doc = DOC_TEXT.replace("sprint log, issue `#<n>`", "sprint log, issue `#300`");
  const r = run(["status", "--write", "--need", "TD lane: app is stuck"], { gh, docText: doc, freeMb: 9000 });
  assert.equal(r.code, 0, r.out);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].slice(0, 4), ["api", "--method", "PATCH", "repos/{owner}/{repo}/issues/300"]);
  assert.equal(writes[0][4], "-f");
  assert.equal(writes[0][5], `body=${JSON.parse(r.out).body}`);
  assert.match(writes[0][5], /Free memory: 9000 MB/);
  assert.deepEqual(JSON.parse(r.out).newNeeds, ["TD lane: app is stuck"]);
  assert.equal(run(["status", "--write"], { gh }).code, 2, "no log issue named");
});

test("between sprints, with docs/sprint.md gone, the night shift still gets its next job", () => {
  const night = { docText: "", now: new Date("2026-10-24T07:10:00Z"), freeMb: 16000, localMinutes: 3 * 60 + 10 };
  const r = main(["next", "night"], { gh: fakeGh({ repo: { labels: ["ready"] } }).gh, ...night });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(JSON.parse(r.out), { mode: "build", issue: 5, reason: "ready, and nothing it depends on is open" });
  assert.equal(
    JSON.parse(main(["next", "night"], { gh: fakeGh().gh, ...night }).out),
    null,
    "sprint-ready is not the night shift's label",
  );
  assert.equal(
    JSON.parse(
      main(["next", "night"], { gh: fakeGh({ repo: { labels: ["ready"] } }).gh, ...night, localMinutes: 10 * 60 }).out,
    ),
    null,
    "by day",
  );
});

test("the night shift never builds an issue a stranger opened, even one labelled ready", () => {
  const night = { docText: "", now: new Date("2026-10-24T07:10:00Z"), freeMb: 16000, localMinutes: 3 * 60 + 10 };
  const ours = main(["next", "night"], { gh: fakeGh({ repo: { labels: ["ready"], strangers: true } }).gh, ...night });
  assert.deepEqual(JSON.parse(ours.out), {
    mode: "build",
    issue: 5,
    reason: "ready, and nothing it depends on is open",
  });
  const theirs = main(["next", "night"], {
    gh: fakeGh({ repo: { labels: ["ready"], author: "stranger" } }).gh,
    ...night,
  });
  assert.equal(JSON.parse(theirs.out), null);
});

test("signed in as nobody, the commands that read comments refuse, and say why", () => {
  const { gh } = fakeGh({ login: "" });
  const r = run(["next", "rules"], { gh });
  assert.equal(r.code, 2);
  assert.match(JSON.parse(r.out).error, /^gh is signed in as nobody, so the queue can't tell/);
});
