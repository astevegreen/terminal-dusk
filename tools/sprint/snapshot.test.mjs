// Tests for loading GitHub's state through the REST API (snapshot.mjs): what the snapshot holds for recorded REST
// answers, that every list is paged, and that only what the owner, collaborators and the agents' App wrote is read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkOf, closesOf, depsOf, loadSnapshot } from "./snapshot.mjs";
import { ownerAnswer } from "./rules.mjs";
import { octoberRepo, restComment, restGh, restIssue, restPr } from "./rest.fake.mjs";

const NOW = new Date("2026-10-21T12:00:00Z");
const load = (gh) => loadSnapshot({ gh, now: NOW, freeMb: 16000, localMinutes: 12 * 60 });

test("a snapshot from REST answers has the open items in full and the closed ones by number and title", () => {
  const S = load(restGh({ ...octoberRepo(), reviewRequired: [104], mainChangedAt: "2026-10-21T11:00:00Z" }).gh);
  assert.deepEqual(S.issues, [
    { number: 4, title: "[task] R4: x", state: "CLOSED", labels: [], deps: null, comments: [] },
    {
      number: 5,
      title: "[task] R5: x",
      state: "OPEN",
      labels: ["lane:rules", "sprint-ready"],
      deps: "#4",
      comments: [],
    },
  ]);
  assert.deepEqual(S.prs, [
    {
      number: 104,
      title: "R4",
      state: "OPEN",
      isDraft: false,
      head: "task/4",
      base: "main",
      labels: ["lane:rules"],
      mergeable: "MERGEABLE",
      autoMerge: false,
      checks: [
        { name: "gate", state: "SUCCESS" },
        { name: "tools-windows", state: "SUCCESS" },
      ],
      closes: [4],
      reviewRequired: true,
      reviewers: [],
      comments: [],
    },
  ]);
  assert.equal(S.mainChangedAt, "2026-10-21T11:00:00Z");
});

test("a pull request's state, draft flag, auto-merge, mergeable, reviewers and checks come from REST", () => {
  const { gh } = restGh({
    prs: [
      restPr({ number: 1, title: "merged", state: "closed", merged: true, head: "a", body: "Fixes #7" }),
      restPr({ number: 2, title: "closed", state: "closed", head: "b" }),
      restPr({
        number: 3,
        title: "open",
        draft: true,
        head: "c",
        base: "task/2",
        autoMerge: true,
        mergeable: false,
        reviewers: ["astevegreen"],
        checks: [
          { name: "a", status: "completed", conclusion: "failure" },
          { name: "b", status: "in_progress", conclusion: null },
          { name: "c", status: "completed", conclusion: "skipped" },
        ],
        statuses: [{ context: "sonar", state: "pending" }],
      }),
      restPr({ number: 4, title: "unknown", head: "d", mergeable: null }),
    ],
  });
  const [merged, closed, open, unknown] = load(gh).prs;
  assert.deepEqual([merged.state, merged.title, merged.closes], ["MERGED", "", [7]]);
  assert.deepEqual([closed.state, closed.title], ["CLOSED", ""]);
  assert.deepEqual(
    [open.state, open.isDraft, open.autoMerge, open.mergeable, open.base, open.reviewers],
    ["OPEN", true, true, "CONFLICTING", "task/2", ["astevegreen"]],
  );
  assert.deepEqual(open.checks, [
    { name: "a", state: "FAILURE" },
    { name: "b", state: "PENDING" },
    { name: "c", state: "SUCCESS" },
    { name: "sonar", state: "PENDING" },
  ]);
  assert.equal(unknown.mergeable, "UNKNOWN");
});

test("every list is read with --paginate and 100 to a page, and no GraphQL gh command runs", () => {
  const { gh, calls } = restGh({ ...octoberRepo({ strangers: true }), reviewRequired: [104] });
  load(gh);
  const lists = calls.filter((c) => c.includes("--paginate") && c[2].includes("?"));
  assert.ok(lists.length >= 6);
  assert.ok(
    calls.filter((c) => c[2]?.includes("?")).every((c) => c.includes("--paginate")),
    "no list is read without it",
  );
  for (const c of lists) assert.match(c[2], /per_page=100/, c.join(" "));
  assert.ok(
    calls.every((c) => c[0] === "api"),
    "only gh api",
  );
});

test("issues come from the issues list without the pull requests GitHub lists among them", () => {
  const S = load(restGh({ ...octoberRepo() }).gh);
  assert.deepEqual(
    S.issues.map((i) => i.number),
    [4, 5],
    "104 is a pull request",
  );
});

test("the repository is public: a stranger's issue, comment or fork's pull request never counts", () => {
  const S = load(restGh(octoberRepo({ strangers: true })).gh);
  // The stranger's issue keeps its number and state, so an issue that names it as a dependency still waits for it,
  // but nothing they wrote: not a title that takes the Decisions issue's place, a label, or an answer.
  assert.deepEqual(
    S.issues.find((i) => i.number === 6),
    { number: 6, title: "", state: "OPEN", labels: [], deps: null, comments: [] },
  );
  assert.deepEqual(
    S.prs.map((p) => p.number),
    [104],
    "a fork's pull request on a task/5 branch, closing #5, is not the task's",
  );
  assert.deepEqual(
    S.prs[0].comments.map((c) => c.author),
    ["greenbeanbot"],
    "the stranger's Held: is not a sprint comment",
  );
});

test("a pull request whose head repository is gone counts as a fork, and is left out", () => {
  const gone = restPr({ number: 7, head: "task/7" });
  gone.head.repo = null;
  assert.deepEqual(load(restGh({ prs: [gone] }).gh).prs, []);
});

test("the App's comments count by its REST login, and a person named greenbean-agent is not the App", () => {
  const comment = (login, association = "NONE") => restComment(login, association, "Held: [blocker] x");
  const authors = (c) => load(restGh(octoberRepo({ comment: c })).gh).prs[0].comments.map((x) => x.author);
  assert.deepEqual(
    authors(comment("greenbean-agent[bot]")),
    ["greenbean-agent[bot]"],
    "the App's Held: holds the work",
  );
  assert.deepEqual(authors(comment("greenbean-agent")), [], "a person who took the plain name");
  assert.deepEqual(authors(comment("astevegreen", "OWNER")), ["astevegreen"]);
  assert.deepEqual(authors(comment("someone", "CONTRIBUTOR")), []);
});

test("an issue the App or a workflow opened is trusted; a stranger's, even one named like them, is not", () => {
  const opened = (login) =>
    load(restGh({ issues: [restIssue({ number: 9, title: "t", login, labels: ["ready"] })] }).gh).issues[0];
  assert.equal(opened("greenbean-agent[bot]").title, "t");
  assert.equal(opened("github-actions[bot]").title, "t");
  assert.equal(opened("greenbean-agent").title, "");
  assert.equal(opened("stranger").title, "");
});

test("an open issue's comments are read across pages, in order, with their time", () => {
  const many = Array.from({ length: 130 }, (_, i) =>
    restComment("greenbeanbot", "COLLABORATOR", `c${i}`, `2026-10-21T10:${String(i % 60).padStart(2, "0")}:00Z`),
  );
  const S = load(restGh({ issues: [restIssue({ number: 5, title: "t", comments: many })] }).gh);
  assert.equal(S.issues[0].comments.length, 130);
  assert.deepEqual(S.issues[0].comments[1], {
    author: "greenbeanbot",
    createdAt: "2026-10-21T10:01:00Z",
    body: "c1",
  });
});

test("a comment in the owner's name posted through a GitHub App (a cloud session) is an agent's, never the owner's answer", () => {
  const ask = restComment(
    "greenbean-agent[bot]",
    "NONE",
    "Blocked: which colour?",
    "2026-10-21T09:00:00Z",
    "greenbean-agent",
  );
  const viaApp = restComment("astevegreen", "OWNER", "Blocked: or red?", "2026-10-21T10:00:00Z", "claude");
  const own = restComment("astevegreen", "OWNER", "blue", "2026-10-21T11:00:00Z");
  const answer = (comments) => {
    const S = load(restGh({ issues: [restIssue({ number: 5, title: "t", labels: ["blocked"], comments })] }).gh);
    return [S.issues[0].comments.map((c) => c.author), ownerAnswer(S.issues[0], S)?.body ?? null];
  };
  assert.deepEqual(answer([ask, viaApp]), [["greenbean-agent[bot]", "astevegreen via claude"], null]);
  assert.deepEqual(answer([ask, viaApp, own]), [
    ["greenbean-agent[bot]", "astevegreen via claude", "astevegreen"],
    "blue",
  ]);
});

test("an open issue or pull request listed with no comments gets no comments call; one with comments still does", () => {
  const one = [restComment("greenbeanbot", "COLLABORATOR", "first"), restComment("astevegreen", "OWNER", "second")];
  const { gh, calls } = restGh({
    issues: [restIssue({ number: 5, title: "quiet" }), restIssue({ number: 7, title: "busy", comments: one })],
    prs: [restPr({ number: 104, head: "task/5" }), restPr({ number: 105, head: "task/7", comments: one })],
  });
  const S = load(gh);
  const read = calls.map((c) => /\/issues\/(\d+)\/comments/.exec(c[2] ?? "")?.[1]).filter(Boolean);
  assert.deepEqual(read, ["7", "105"], "only the items with comments");
  assert.deepEqual(
    S.issues.map((i) => i.comments.map((c) => c.body)),
    [[], ["first", "second"]],
  );
  assert.deepEqual(
    S.prs.map((p) => p.comments.map((c) => c.body)),
    [[], ["first", "second"]],
  );
});

test("closesOf reads GitHub's closing keywords for this repository, in order, once each", () => {
  assert.deepEqual(
    closesOf("Closes #5\n\nfixes: o/r#7 and resolved https://github.com/o/r/issues/9, close #5", "o/r"),
    [5, 7, 9],
  );
  assert.deepEqual(closesOf("Fixes other/repo#3. Closes #4.", "o/r"), [4], "another repository's issue");
  assert.deepEqual(closesOf("This prefix #3 and closes the gap, see #8", "o/r"), []);
  assert.deepEqual(closesOf(null, "o/r"), []);
});

// The expected values are what the regular expression depsOf replaced gave for each body (checked when it was replaced),
// except the empty section right before another heading: it read on into that next section, which was a bug.
test("depsOf reads the text under the Depends on heading, up to the next ### section", () => {
  const cases = [
    ["### Summary\nx\n\n### Depends on\n\n#4, #5\n\n### Notes\nz", "#4, #5"],
    ["### Depends on\n#4\n#6\n### Read first\nfiles", "#4\n#6"],
    ["x\n### Depends on\n#4", "#4"],
    ["x\n### Depends on\n", ""],
    ["x\n### Depends on", null],
    ["### Depends on\r\n\r\n#4\r\n#6\r\n\r\n### Notes\r\n", "#4\r\n#6"],
    ["### depends ON\n\n\n  #4  \n", "#4"],
    ["###   Depends on  \n#4", "#4"],
    ["### Depends on\n### Notes\nz", ""],
    ["no heading here\n#4", null],
    ["", null],
    [undefined, null],
    [null, null],
  ];
  for (const [body, expected] of cases) {
    assert.equal(depsOf(body), expected, JSON.stringify(body));
  }
});

test("checkOf reads REST's lower-case check runs and commit statuses", () => {
  assert.deepEqual(checkOf({ name: "g", status: "completed", conclusion: "success" }), { name: "g", state: "SUCCESS" });
  assert.deepEqual(checkOf({ name: "g", status: "queued", conclusion: null }), { name: "g", state: "PENDING" });
  assert.deepEqual(checkOf({ name: "g", status: "completed", conclusion: "timed_out" }), {
    name: "g",
    state: "FAILURE",
  });
  assert.deepEqual(checkOf({ context: "s", state: "error" }), { name: "s", state: "FAILURE" });
  assert.deepEqual(checkOf({ context: "s", state: "success" }), { name: "s", state: "SUCCESS" });
});
