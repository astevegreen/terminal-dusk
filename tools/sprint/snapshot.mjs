// GitHub's state as a snapshot for rules.mjs, read through the REST API only (tools/github-rest.mjs): the `gh issue
// list` and `gh pr list` commands this replaced use GraphQL, which cloud sessions can't reach (HTTP 403). Every
// list is paged (`gh api --paginate`). gh is (args) => stdout and throws when gh fails.
// The repository is public, so only what collaborators wrote is read (github-trust.mjs): a stranger's issue keeps its
// number and state but nothing they wrote, a fork's pull request is left out, and so is a stranger's comment.
import os from "node:os";
import { collaborators, fromFork, trustedComment, trustedIssue } from "../github-trust.mjs";
import { crossRepository, everyItem } from "../github-rest.mjs";
import { report } from "../sonar.mjs";
import { OWNER, SONAR_CHECK } from "./rules.mjs";

const REPO = "repos/{owner}/{repo}";
const SEARCH = "search/issues?q=repo:{owner}/{repo}+is:pr";

// A check run (name, status, conclusion) or a commit status (context, state), as REST names them: lower case.
export function checkOf(c) {
  const name = c.name ?? c.context;
  const raw = String(c.conclusion || c.state || "").toUpperCase();
  if (c.status && String(c.status).toUpperCase() !== "COMPLETED") return { name, state: "PENDING" };
  if (["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"].includes(raw))
    return { name, state: "FAILURE" };
  return { name, state: ["SUCCESS", "NEUTRAL", "SKIPPED"].includes(raw) ? "SUCCESS" : "PENDING" };
}

// The comments the queue reads: the owner's, collaborators' and the agents' App, as { author, createdAt, body }.
// A cloud session posts in the owner's name through a GitHub App (performed_via_github_app "claude"): its author
// reads "<owner> via <app>", so it counts as an agent's comment and never as the owner's own answer.
function trustedComments(gh, n) {
  return everyItem(gh, `${REPO}/issues/${n}/comments?per_page=100`, {
    pick: {
      login: ".user.login",
      authorAssociation: ".author_association",
      createdAt: ".created_at",
      body: ".body",
      viaApp: ".performed_via_github_app.slug",
    },
  })
    .filter((c) => trustedComment({ author: { login: c.login }, authorAssociation: c.authorAssociation }))
    .map((c) => ({ author: authorOf(c), createdAt: c.createdAt, body: c.body ?? "" }));
}
const authorOf = (c) => (c.login === OWNER && c.viaApp ? `${OWNER} via ${c.viaApp}` : (c.login ?? ""));

// The text under an issue's "### Depends on" heading, up to the next "###" line; null with no heading, or with the
// heading on the last line (nothing, not even a line break, follows it).
const DEPENDS_HEADING = /^###\s*depends on$/i;
export function depsOf(body) {
  const lines = String(body ?? "").split("\n"); // a CRLF leaves its \r on the line, which trim() drops
  const at = lines.findIndex((l) => DEPENDS_HEADING.test(l.trim()));
  if (at < 0 || at === lines.length - 1) return null;
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((l) => l.startsWith("###"));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
}

// The issues a pull request closes, from GitHub's closing keywords in its body (closingIssuesReferences, the GraphQL
// field, has no REST twin): "Closes #5", "fixes: owner/repo#5", "resolved https://github.com/owner/repo/issues/5",
// of this repository only, in order of appearance.
const KEYWORD = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?[ \t]+(\S+)/gi;
const REF = /^(?:https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/|([\w.-]+\/[\w.-]+)?#)(\d+)/;
export function closesOf(body, repo) {
  const found = new Set();
  for (const [, token] of String(body ?? "").matchAll(KEYWORD)) {
    const m = REF.exec(token);
    const from = m?.[1] ?? m?.[2];
    if (m && (!from || from.toLowerCase() === String(repo).toLowerCase())) found.add(Number(m[3]));
  }
  return [...found];
}

const MERGEABLE = { true: "MERGEABLE", false: "CONFLICTING" };

// One open pull request from the repository: what its list entry lacks (mergeable, checks, comments).
function openPr(gh, listed, plain) {
  const p = JSON.parse(gh(["api", `${REPO}/pulls/${listed.number}`]));
  const sha = p.head?.sha;
  const runs = everyItem(gh, `${REPO}/commits/${sha}/check-runs?per_page=100`, {
    list: ".check_runs[]",
    pick: { name: ".name", status: ".status", conclusion: ".conclusion" },
  });
  const statuses = everyItem(gh, `${REPO}/commits/${sha}/status?per_page=100`, {
    list: ".statuses[]",
    pick: { context: ".context", state: ".state" },
  });
  return {
    title: p.title ?? "",
    isDraft: Boolean(p.draft),
    labels: (p.labels ?? []).map((l) => l.name),
    mergeable: MERGEABLE[p.mergeable] ?? "UNKNOWN",
    autoMerge: Boolean(p.auto_merge),
    checks: [...runs, ...statuses].map(checkOf),
    reviewers: (p.requested_reviewers ?? []).map((r) => r.login),
    comments: plain(p.number),
  };
}

const pullsAll = (gh) =>
  everyItem(gh, `${REPO}/pulls?state=all&per_page=100`, {
    pick: {
      number: ".number",
      state: ".state",
      mergedAt: ".merged_at",
      head: ".head.ref",
      base: ".base.ref",
      headRepo: ".head.repo.full_name",
      baseRepo: ".base.repo.full_name",
      body: ".body",
    },
  }).map((p) => ({
    ...p,
    isCrossRepository: crossRepository({
      head: { repo: { full_name: p.headRepo } },
      base: { repo: { full_name: p.baseRepo } },
    }),
  }));

// GitHub lists pull requests among the issues: `listed` has both, and each one's comment count.
const listIssues = (gh, state, pick) =>
  everyItem(gh, `${REPO}/issues?state=${state}&per_page=100`, {
    pick: { number: ".number", pr: ".pull_request", ...pick },
  });
const issuesOf = (listed) => listed.filter((i) => !i.pr).map((i) => ({ ...i, author: { login: i.login ?? "" } }));

// GitHub's state as a snapshot for rules.mjs: open items in full, closed ones by number and title.
export function loadSnapshot({
  gh,
  now = new Date(),
  freeMb = Math.floor(os.freemem() / 1048576),
  localMinutes = now.getHours() * 60 + now.getMinutes(),
}) {
  const openListed = listIssues(gh, "open", {
    title: ".title",
    login: ".user.login",
    labels: ".labels",
    body: ".body",
    commentCount: ".comments",
  });
  // An item the list shows with no comments has nothing to read: its comments call would answer [].
  const quiet = new Set(openListed.filter((i) => i.commentCount === 0).map((i) => i.number));
  const commentsOf = (n) => (quiet.has(n) ? [] : trustedComments(gh, n));
  const openIssues = issuesOf(openListed);
  const allIssues = issuesOf(listIssues(gh, "all", { title: ".title", login: ".user.login", state: ".state" }));
  const allPrs = pullsAll(gh);
  const awaitingOwner = new Set(
    everyItem(gh, `${SEARCH}+is:open+review:required&per_page=100`, {
      list: ".items[]",
      pick: { number: ".number" },
    }).map((p) => p.number),
  );
  const mainChangedAt = gh(["api", `${REPO}/commits/main`, "--jq", ".commit.committer.date"]).trim();
  const team = collaborators(gh);

  const open = new Map(openIssues.filter((i) => trustedIssue(i, team)).map((i) => [i.number, i]));
  const issues = allIssues.map((i) => {
    if (!trustedIssue(i, team))
      return { number: i.number, title: "", state: i.state.toUpperCase(), labels: [], deps: null, comments: [] };
    const o = open.get(i.number);
    return {
      number: i.number,
      title: i.title,
      state: o ? "OPEN" : i.state.toUpperCase(),
      labels: (o?.labels ?? []).map((l) => l.name),
      deps: depsOf(o?.body),
      comments: o ? commentsOf(i.number) : [],
    };
  });
  const prs = allPrs
    .filter((p) => !fromFork(p))
    .map((p) => {
      const isOpen = p.state === "open";
      const o = isOpen ? openPr(gh, p, commentsOf) : null;
      let state = "OPEN";
      if (!isOpen) state = p.mergedAt ? "MERGED" : "CLOSED";
      return {
        number: p.number,
        title: o?.title ?? "",
        state,
        isDraft: Boolean(o?.isDraft),
        head: p.head,
        base: p.base,
        labels: o?.labels ?? [],
        mergeable: o?.mergeable ?? "UNKNOWN",
        autoMerge: Boolean(o?.autoMerge),
        checks: o?.checks ?? [],
        closes: closesOf(p.body, p.baseRepo),
        reviewRequired: awaitingOwner.has(p.number),
        reviewers: o?.reviewers ?? [],
        comments: o?.comments ?? [],
      };
    });
  // Sonar's findings only for pull requests whose Sonar check failed (tools/sonar.mjs, read through GitHub).
  const sonar = {};
  for (const p of prs.filter((x) => x.checks.some((c) => c.name === SONAR_CHECK && c.state === "FAILURE"))) {
    const r = report(String(p.number), { gh });
    if (r.code !== 0) throw new Error(r.out);
    sonar[p.number] = r.out
      .split("\n")
      .map((l) => /^\d+ × (.*)$/.exec(l)?.[1])
      .filter(Boolean);
  }
  return { now, freeMb, localMinutes, owner: OWNER, issues, prs, sonar, mainChangedAt };
}

// The extra facts the status block shows: merges since the window opened, and the last merge to main with CI.
export function statusFacts(doc, gh) {
  const since = doc.window?.start?.toISOString().slice(0, 16);
  const merged = since
    ? everyItem(gh, `${SEARCH}+is:merged+merged:%3E%3D${since}:00Z&per_page=100`, {
        list: ".items[]",
        pick: { number: ".number", labels: ".labels" },
      }).map((p) => ({ number: p.number, labels: p.labels.map((l) => l.name) }))
    : [];
  // gh pr list ordered by creation, newest first: so does this search.
  const [found] = JSON.parse(gh(["api", `${SEARCH}+is:merged+base:main&sort=created&order=desc&per_page=1`])).items;
  const last = found && { number: found.number, title: found.title, mergedAt: found.pull_request?.merged_at };
  const [run] = JSON.parse(
    gh(["run", "list", "--branch", "main", "--workflow", "CI", "--limit", "1", "--json", "conclusion,status"]),
  );
  const oldBody = doc.logIssue ? (JSON.parse(gh(["api", `${REPO}/issues/${doc.logIssue}`])).body ?? "") : "";
  return { merged, lastMain: last && { ...last, ci: run ? run.conclusion || run.status : "unknown" }, oldBody };
}
