// A stand-in for `gh` that answers the way GitHub's REST API does, for the sprint queue's tests. It is given a
// repository's state as REST objects (restIssue, restPr, restComment below) and answers `gh api` calls from it. A
// `--jq` of the form `<list> [| {name: .dotted.path, …}] | tojson` is run here (`--paginate`'s output: one JSON object per
// line). Any `issue …` or `pr …` command, which are GraphQL, throws the 403 a cloud session gets, except `pr ready` and
// `pr merge`, which the queue still runs (they have no REST route) and the caller refuses. Every call is kept
// in `calls`, and each write (a --method other than GET) in `writes`.
import { WHO_AM_I } from "../github-trust.mjs";

// app: the GitHub App it was posted through (performed_via_github_app), as a cloud session posts as the owner.
export const restComment = (login, association, body, at = "2026-10-21T10:00:00Z", app = null) => ({
  user: { login },
  author_association: association,
  created_at: at,
  body,
  performed_via_github_app: app ? { slug: app } : null,
});

export const restIssue = ({
  number,
  title,
  login = "greenbeanbot",
  state = "open",
  labels = [],
  body = "",
  comments = [],
}) => ({ number, title, state, user: { login }, labels: labels.map((name) => ({ name })), body, comments });

// fork: the head is in another repository. checks: check runs; statuses: commit statuses.
export const restPr = ({
  number,
  title = "",
  state = "open",
  merged = false,
  draft = false,
  fork = false,
  head = "",
  base = "main",
  labels = [],
  mergeable = true,
  autoMerge = false,
  body = "",
  checks = [],
  statuses = [],
  reviewers = [],
  comments = [],
}) => ({
  number,
  title,
  state,
  merged_at: merged ? "2026-10-21T08:00:00Z" : null,
  draft,
  head: { ref: head, sha: `sha${number}`, repo: { full_name: fork ? "stranger/repo" : "o/r" } },
  base: { ref: base, repo: { full_name: "o/r" } },
  labels: labels.map((name) => ({ name })),
  mergeable,
  auto_merge: autoMerge ? { merge_method: "squash" } : null,
  body,
  requested_reviewers: reviewers.map((login) => ({ login })),
  checks,
  statuses,
  comments,
});

const at = (obj, path) =>
  path
    .split(".")
    .filter(Boolean)
    .reduce((v, k) => v?.[k], obj) ?? null;

// Runs `<list> | {a: .x.y, b: .z} | tojson` over a REST answer, as gh would for --jq.
function jq(answer, expr) {
  const m = /^(\S*)\[\](?: \| \{(.*)\})? \| tojson$/.exec(expr ?? "");
  if (!m) throw new Error(`the fake gh can't run --jq ${expr}`);
  const items = at(answer, m[1]) ?? answer;
  const fields = m[2]?.split(", ").map((f) => f.split(": "));
  const shaped = (i) => (fields ? Object.fromEntries(fields.map(([k, p]) => [k, at(i, p)])) : i);
  return items.map((i) => JSON.stringify(shaped(i))).join("\n") + "\n";
}

// The repository the queue tests share: issue #5 (open, waits on #4) and pull request #104 (open, closes #4). labels:
// issue #5's; author: who opened it; strangers: add what someone without access can write now the repository is
// public (an issue #6, a comment on #104, a fork's pull request #106); comment: one more comment on #104.
export function octoberRepo({
  labels = ["lane:rules", "sprint-ready"],
  author = "greenbeanbot",
  strangers = false,
  comment,
} = {}) {
  const by = (login, association, body) => restComment(login, association, body);
  const ok = [{ name: "gate", status: "completed", conclusion: "success" }];
  const prComments = [
    ...(strangers
      ? [by("greenbeanbot", "COLLABORATOR", "Fixed."), by("stranger", "NONE", "Held: [blocker] stop")]
      : []),
    ...(comment ? [comment] : []),
  ];
  return {
    issues: [
      restIssue({ number: 4, title: "[task] R4: x", state: "closed" }),
      restIssue({
        number: 5,
        title: "[task] R5: x",
        login: author,
        labels,
        body: "### Depends on\n\n#4",
      }),
      ...(strangers
        ? [
            restIssue({
              number: 6,
              title: "Decisions for the owner",
              login: "stranger",
              labels: ["ready"],
              body: "### Depends on\n\n#5",
              comments: [by("stranger", "NONE", "#5 yes")],
            }),
          ]
        : []),
    ],
    prs: [
      restPr({
        number: 104,
        title: "R4",
        head: "task/4",
        labels: ["lane:rules"],
        body: "Closes #4",
        checks: [...ok, { name: "tools-windows", status: "completed", conclusion: "success" }],
        comments: prComments,
      }),
      ...(strangers ? [restPr({ number: 106, title: "R5", fork: true, head: "task/5", body: "Closes #5" })] : []),
    ],
  };
}

export function restGh({
  login = "greenbeanbot",
  team = ["astevegreen", "greenbeanbot"],
  issues = [],
  prs = [],
  mainChangedAt = "2026-10-21T11:00:00Z",
  reviewRequired = [],
  mergedSince = [],
  lastMerged = null,
  ci = null,
  nextIssue = 401,
  fail,
} = {}) {
  const calls = [];
  const writes = [];
  // GitHub lists a pull request as an issue too.
  // REST's issue list shows each item's comment count, not the comments.
  const counted = (i) => ({ ...i, comments: i.comments.length });
  const asIssue = (p) => ({
    ...restIssue({ number: p.number, title: p.title, state: p.state }),
    comments: p.comments.length,
    pull_request: {},
  });
  const listed = (items, state) => items.filter((i) => state === "all" || i.state === "open");
  const item = (n) => [...issues, ...prs].find((i) => i.number === Number(n));
  const pr = (n) => prs.find((p) => p.number === Number(n));
  // [what the endpoint looks like, its answer (match, paged) => stdout]
  const routes = [
    [/^search\/issues.*review:required/, (m, paged) => paged({ items: reviewRequired.map((number) => ({ number })) })],
    [/^search\/issues.*merged:%3E%3D/, (m, paged) => paged({ items: mergedSince })],
    [/^search\/issues/, () => JSON.stringify({ items: lastMerged ? [lastMerged] : [] })],
    [/\/collaborators/, () => team.join("\n") + "\n"],
    [/\/commits\/main$/, () => mainChangedAt + "\n"],
    [
      /\/issues\?state=(open|all)/,
      (m, paged) => paged([...listed(issues, m[1]).map(counted), ...listed(prs, m[1]).map(asIssue)]),
    ],
    [/\/pulls\?state=(open|all)/, (m, paged) => paged(listed(prs, m[1]))],
    [/\/issues\/(\d+)\/comments/, (m, paged) => paged(item(m[1]).comments)],
    [/\/issues\/(\d+)$/, (m) => JSON.stringify(item(m[1]))],
    [/\/pulls\/(\d+)$/, (m) => JSON.stringify(pr(m[1]))],
    [/\/commits\/sha(\d+)\/check-runs/, (m, paged) => paged({ check_runs: pr(m[1]).checks })],
    [/\/commits\/sha(\d+)\/status/, (m, paged) => paged({ statuses: pr(m[1]).statuses })],
  ];
  const api = (args, key) => {
    const url = args.find((a) => a.startsWith("repos/") || a.startsWith("search/"));
    if (args.includes("--method") && args[args.indexOf("--method") + 1] !== "GET") {
      writes.push(args);
      return url.endsWith("}/issues") ? JSON.stringify({ number: nextIssue }) : "{}";
    }
    const expr = args.includes("--jq") ? args[args.indexOf("--jq") + 1] : null;
    const paged = (items) => {
      if (!args.includes("--paginate")) throw new Error(`${key}: a list must be read with --paginate`);
      return jq(items, expr);
    };
    const [pattern, answer] = routes.find(([p]) => p.test(url)) ?? [];
    if (!pattern) throw new Error(`the fake gh has no answer for ${key}`);
    return answer(pattern.exec(url), paged);
  };
  const gh = (args) => {
    calls.push(args);
    const key = args.join(" ");
    if (fail && key.includes(fail)) throw new Error(`gh api ${fail}: HTTP 502`);
    if (key === WHO_AM_I.join(" ")) return `${login}\n`;
    if (args[0] === "run") return JSON.stringify(ci ? [ci] : []);
    if (args[0] === "pr" && ["ready", "merge"].includes(args[1])) return ""; // no REST route: the caller's to refuse
    if (args[0] !== "api") throw new Error(`gh ${args[0]} ${args[1]}: HTTP 403: GitHub GraphQL is not available`);
    return api(args, key);
  };
  return { gh, calls, writes };
}
