// Hands Gemini (agy, headless) read-only material and posts its answer to GitHub itself.
// Gemini never gets GitHub access or write permission; a failed run posts one "skipped" line. It works in a copy of the
// files committed at HEAD; of this PC it can read only that and the temp folder (gemini/tracked-copy.mjs).
// Usage: node tools/gemini-audit.mjs specs <issue numbers...> | pr <n> [--asked "<owner's words>"] | prs | weekly |
// narrative [--dry-run]
// `pr <n>` is the merge gate (tools/gemini/rails.mjs): it audits one pull request, asks the rail question in the same
// call when the diff touches a rail, posts the answer, and prints one line of JSON with the verdict (merge, fix, hold,
// retry or second-review). It runs last, after the reviewer, CI and Sonar (CLAUDE.md, Finishing), and spends agy's
// quota only where it is most effective (owner, 22 Dec 2026): on a rail always, and on a high-risk path while over
// 40% of the week's Gemini usage is left (agy-quota.mjs, GAUGE_MIN); below that, or when agy can't answer, a second,
// fresh reviewer reads the high-risk change instead (verdict second-review). After a fix push it carries a small safe
// delta over, or reviews only the delta. Every review adds one line to the quota ledger (agy.mjs, LEDGER_FILE).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEEP_PATHS,
  GAUGE_MIN,
  appendLedger,
  askFirstAvailable,
  askModel,
  buildPrompt,
  byLine,
  gaugeAllows,
  geminiLeft,
  pickDepth,
  readLedger,
  reviewModels,
} from "./gemini/agy.mjs";
import { apiFor } from "./gemini/gemini-api.mjs";
import { REPO, askOnce, askedFor, ledgerLine, plan, prMaterial } from "./gemini/pr-plan.mjs";
import {
  decide,
  everStopped,
  openBlockers,
  priorVerdict,
  readVerdict,
  reusableVerdict,
  secondReview,
  verdictMarker,
} from "./gemini/rails.mjs";
import {
  comment,
  comments,
  createIssue,
  is403,
  issue,
  openIssues,
  openPullRequests,
  pullRequest,
} from "./github-rest.mjs";
import { specText } from "./gemini/spec-text.mjs";
import { askInCopy, publicText } from "./gemini/tracked-copy.mjs";
import { collaborators, fromFork, signedInLogin, trustedComment, trustedIssue } from "./github-trust.mjs";
import { writeMapOfCopy } from "./repo-map.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const MARKER = "<!-- gemini-audit -->";
const USAGE =
  'usage: node tools/gemini-audit.mjs specs <n...> | pr <n> [--asked "<owner\'s words>"] | prs | weekly | narrative [--dry-run]';
export { REPO };
const PINNED = { weekly: "Gemini weekly audit", narrative: "How the code is organised" };

const argv = process.argv.slice(2);
const DRY = argv.includes("--dry-run");
const at = argv.indexOf("--asked");
// The words after --asked; another flag there is no words, and the usage error says so. Nothing here can check that
// the owner said them (agy on #753): they carry the same trust as CLAUDE.md's `Owner's yes:` rule, whose comment and
// `Requested:` trailer quote the same words where the owner can see them.
const ASKED = at >= 0 && !String(argv[at + 1] ?? "").startsWith("--") ? argv[at + 1] : undefined;
const [mode, ...numbers] = argv.filter((a, k) => a !== "--dry-run" && (at < 0 || (k !== at && k !== at + 1)));
// Made on first use, so importing this file (the tests do) leaves nothing behind.
let tmp;
const tmpDir = () => (tmp ??= mkdtempSync(path.join(os.tmpdir(), "gemini-audit-")));

function run(cmd, args, timeout = 11 * 60_000, cwd = ROOT) {
  return spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
    timeout,
  });
}
function gh(...args) {
  const r = run("gh", args);
  if (r.status !== 0)
    throw new Error(
      `gh ${args.slice(0, 2).join(" ")} failed: ${(r.stderr || r.error?.message || "").trim().split("\n")[0]}`,
    );
  return r.stdout;
}

// The login gh is signed in as: the account this script posts its audits under (github-trust.mjs,
// signedInLogin): the agents' App, greenbean-agent, or the owner without it.
function signedIn() {
  return signedInLogin((args) => gh(...args));
}

// The models agy offers, asked of `agy models` once per run however many audits it makes (agy.mjs, reviewModels).
let listing;
const agyModels = (args) => (listing ??= run("agy", args));

// what: what is reviewed, for pickDepth; deepPaths: extra path prefixes that make it a deep review; order: which of
// agy.mjs's ORDERS asks, instead of the depth's (a rail change's "rail"); api: askModel's `api`, instead of
// apiFor(what.kind) (a rail change's NO_API); also: a second prompt appended to the first, so one call answers both
// (the rail question). Returns { model, response, passed, seconds, tokens, depth, why, note }, so the comment can
// say which model answered and why it was chosen, and name a Gemini model nobody has sorted yet.
function askGemini(promptName, material, what, { deepPaths = DEEP_PATHS, order, api = apiFor(what.kind), also } = {}) {
  const read = (name) => readFileSync(path.join(ROOT, "tools", "gemini", "prompts", `${name}.md`), "utf8");
  const text = also ? `${read(promptName).trim()}\n\n${read(also)}` : read(promptName);
  // A folder of its own, so agy gets this review's material and copy only.
  const dir = mkdtempSync(path.join(tmpDir(), "ask-"));
  const agy = (args, cwd) => run("agy", args, undefined, cwd);
  return askInCopy(ROOT, dir, agy, (inCopy, extra) => {
    // git ignores the map that a whole-repo audit starts from, so the copy gets one of its own files.
    if (what.kind === "repo") writeMapOfCopy(path.join(dir, "repo"));
    const file = material ? path.join(dir, "material.md") : undefined;
    if (file) writeFileSync(file, material);
    const prompt = buildPrompt(text, file);
    const pick = pickDepth(what, deepPaths);
    const picked = reviewModels(agyModels, order ?? pick.depth);
    const answer = askFirstAvailable(picked.models, (model, meter) =>
      askModel(inCopy, prompt, model, extra, api, meter),
    );
    return { ...answer, ...pick, note: picked.note };
  });
}

function post(kind, number, text) {
  const body = `${MARKER}\n${text}\n`;
  if (DRY) return console.log(`--- would comment on ${kind} #${number} ---\n${body}`);
  const file = path.join(tmpDir(), `comment-${kind}-${number}.md`);
  writeFileSync(file, body);
  // Through REST, not `gh <kind> comment`, which needs GraphQL (tools/github-rest.mjs).
  comment((args) => gh(...args), number, file);
}

// The answering model may be a Claude model (agy.mjs, ORDERS); the by-line names it. The model-list note (agy lists
// a Gemini model nobody has sorted, or no Helium at the effort reviews use) is quoted under the by-line, line by line,
// so a note of two lines stays two lines; YODC's and the course's audits post it the same way.
export const report = (label, answer) =>
  [
    `**Gemini audit: ${label}**`,
    `_${byLine(answer)}_`,
    ...(answer.note
      ? [
          answer.note
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n"),
        ]
      : []),
    "",
    answer.response,
  ].join("\n");
const skipped = (err) => `Gemini audit skipped: ${publicText(err.message, [ROOT])}`;

// One issue's spec as the audits read it (gemini/spec-text.mjs).
const issueText = (n, ghRun = gh) => specText(issue((args) => ghRun(...args), n));

// The open issue a collaborator opened under this title: anyone can open an issue of the same name.
export function pinnedIssueOf(issues, title, team) {
  return issues.find((i) => i.title === title && trustedIssue(i, team))?.number;
}

// That issue's number, opened and pinned when there is none. Every open issue is read, so strangers' issues of the
// same title can't push the collaborator's off a page.
export function pinnedIssue(title, { gh: run = gh, dry = DRY, log = console.error } = {}) {
  const rest = (args) => run(...args);
  const found = pinnedIssueOf(openIssues(rest), title, collaborators(rest));
  if (found) return found;
  if (dry) return 0;
  const n = createIssue(rest, title, "One comment per run from tools/gemini-audit.mjs.");
  try {
    run("issue", "pin", String(n));
  } catch (err) {
    // Pinning has no REST route, so a cloud session can't: the audit goes on with the issue unpinned.
    if (!is403(err)) throw err;
    log(`#${n} is not pinned: ${err.message}`);
  }
  return n;
}

// Each issue's spec in turn, for the spec audit. A plain map(issueText) would pass the list index as ghRun.
export const specMaterial = (ns, ghRun = gh) => ns.map((n) => issueText(n, ghRun)).join("\n---\n\n");

const LEDGER = { read: readLedger, append: appendLedger };
const gauge = () => geminiLeft((args) => run("agy", args, 60_000));
const IO = { gh, ask: askGemini, post, me: signedIn, gauge };

// The second-review verdict when the week's Gemini usage is too low for a high-risk review, else null.
function lowGauge(io, earlier) {
  const left = io.gauge();
  if (gaugeAllows(left)) return null;
  const share = (n) => `${Math.floor(n * 100)}%`;
  return secondReview(
    `agy was not asked: ${share(left)} of the week's Gemini usage is left, and it reads high-risk work only above ${share(GAUGE_MIN)}`,
    earlier,
  );
}

// The specs of these issues, which count as high-risk: agy's answer goes on each issue, or, when the gauge is low or
// agy can't answer, the second-review verdict. Returns one { issue, verdict, why } for each issue agy did not read.
export function auditSpecs(ns, io = IO) {
  if (!ns.length) throw new Error("specs needs at least one issue number");
  const unread = ({ verdict, why }) =>
    ns.map((n) => {
      io.post("issue", n, `**Verdict: ${verdict}**: ${why}.`);
      return { issue: Number(n), verdict, why };
    });
  const low = lowGauge(io);
  if (low) return unread(low);
  // Outside the try: an issue GitHub can't give is an error, not agy failing to answer.
  const material = specMaterial(ns, io.gh);
  let answer;
  try {
    answer = io.ask("spec-audit", material, { kind: "spec" });
  } catch (err) {
    return unread(decide({ review: { ok: false, error: err.message } }));
  }
  // The prompt asks for one "## #<n>" section per issue; post each issue its own section.
  for (const n of ns) {
    const section = new RegExp(String.raw`^## #${n}\b[\s\S]*?(?=^## #\d+|(?![\s\S]))`, "m").exec(answer.response)?.[0];
    io.post("issue", n, report("spec", { ...answer, response: section ?? answer.response }));
  }
  return [];
}

// The merge gate for one pull request: agy's review, with the rail question in the same call when the diff touches a
// rail. In order:
// - a verdict this script already posted for the same commit is reused, unless it was a retry (rails.mjs,
//   reusableVerdict);
// - a change off the high-risk paths and rails, or Dependabot's (skipReason), merges on the reviewer, CI and Sonar,
//   with a comment saying so;
// - after an earlier `merge` or `fix` that this PC's ledger recorded (rails.mjs, priorVerdict), a small delta off
//   the high-risk paths and rails carries the merge over, and anything else is reviewed as the delta alone, with
//   the earlier verdict as context (agy.mjs, carryOver);
// - otherwise the whole pull request is reviewed.
// Before agy is asked, a pull request off the rails checks the weekly gauge (lowGauge); a rail never does.
// io stands in for gh, agy, its gauge, the comment, the signed-in login and the ledger in the tests. It reads through REST, so
// it runs in cloud sessions too, where GraphQL (`gh pr view`) is refused (tools/github-rest.mjs). asked: the
// owner's own words, when they asked for a loosening.
export function auditPr(number, io = IO, { asked = ASKED } = {}) {
  const ghArgs = (args) => io.gh(...args);
  const ledger = io.ledger ?? LEDGER;
  const pr = pullRequest(ghArgs, number);
  // The repository is public: a stranger's diff and description never reach agy, and get no verdict.
  if (fromFork(pr)) throw new Error(`pull request #${pr.number} is from a fork, so it is not audited`);
  pr.comments = comments(ghArgs, number);
  // Who this script posts as is asked only when a comment carries a verdict, so a first audit costs no extra call.
  const marked = pr.comments.some((c) => readVerdict(c.body));
  const me = marked ? io.me() : null;
  const old = marked ? reusableVerdict(pr.comments, pr.headRefOid, me) : null;
  if (old) return { pr: pr.number, ...old, reused: true };
  const finish = (verdict, mode, answer, parts, rails = []) => {
    io.post("pr", pr.number, [verdictMarker(verdict), ...parts].join("\n\n"));
    const line = ledgerLine(pr.number, pr.headRefOid, mode, verdict.verdict, answer);
    // A dry run posts nothing, so it records nothing either: a later review must not build on it.
    if (!DRY) ledger.append(verdict.from ? { ...line, from: verdict.from } : line);
    return { pr: pr.number, ...verdict, rails };
  };
  const prior = marked
    ? priorVerdict(pr.comments, pr.headRefOid, me, ledger.read(), { repo: REPO, pr: pr.number })
    : null;
  const stopped = marked && everStopped(pr.comments, me);
  const next = plan(pr, io.gh("pr", "diff", String(number)), prior, stopped, ghArgs);
  if (next.verdict) return finish(next.verdict, next.mode, {}, [`**Verdict: merge**: ${next.verdict.why}.`]);
  const { hits, onRail } = next;
  const said = (v) => `**Verdict: ${v.verdict}**: ${v.why}.`;
  const earlier = marked ? openBlockers(pr.comments, me) : [];
  const low = onRail ? null : lowGauge(io, earlier);
  if (low) return finish({ sha: pr.headRefOid, ...low }, "gauge", {}, [said(low)]);
  const material = `${next.preamble}${prMaterial(pr, next.diff, io.gh)}${hits.length ? askedFor(asked) : ""}`;
  const review = askOnce(io.ask, material, { kind: "change", ...next.stats }, hits, onRail);
  const verdict = {
    sha: pr.headRefOid,
    ...decide({ review, rail: hits.length ? review : null, hits, onRail, earlier }),
  };
  const label = hits.length ? `pull request and rails (${hits.map((h) => h.file).join(", ")})` : "pull request";
  const shown = next.mode === "delta" ? `${label}, changes since ${prior.sha.slice(0, 8)}` : label;
  const parts = [review.ok ? report(shown, review) : skipped(new Error(review.error)), said(verdict)];
  return finish(
    verdict,
    next.mode,
    review,
    parts,
    hits.map((h) => h.file),
  );
}

// The open pull requests from this repository's own branches without an audit yet, or whose newest audit could not
// run (verdict retry). A fork's pull request is never due, and only a collaborator's comment is an audit.
export function duePrs(open) {
  const due = (p) => {
    const audits = p.comments.filter((c) => trustedComment(c) && c.body.includes(MARKER));
    return !audits.length || readVerdict(audits.at(-1).body)?.verdict === "retry";
  };
  return open.filter((p) => !fromFork(p) && due(p));
}

// Every due pull request, one JSON line each. A fork's comments are not even read.
export function auditDuePrs({ gh: run = gh, audit = auditPr, post: send = post, log = console.log } = {}) {
  const rest = (args) => run(...args);
  const open = openPullRequests(rest)
    .filter((p) => !fromFork(p))
    .map((p) => ({ ...p, comments: comments(rest, p.number) }));
  for (const pr of duePrs(open)) {
    try {
      log(JSON.stringify(audit(pr.number)));
    } catch (err) {
      send("pr", pr.number, skipped(err));
    }
  }
}

function repoWide(promptName, label) {
  const n = pinnedIssue(PINNED[mode]);
  const date = new Date().toISOString().slice(0, 10);
  // The model can run no command, so the narrative's "what changed since last month" reads a month of git log here.
  const log =
    mode === "narrative"
      ? `# git log, last month\n\n${run("git", ["log", "--since=1 month ago", "--no-merges", "--date=short", "--format=%h %ad %s"]).stdout}`
      : null;
  let text;
  try {
    text = report(`${label} ${date}`, askGemini(promptName, log, { kind: "repo" }));
  } catch (err) {
    text = skipped(err);
  }
  post("issue", n, text);
}

if (import.meta.main) {
  try {
    if (mode === "specs") for (const r of auditSpecs(numbers)) console.log(JSON.stringify(r));
    else if (mode === "pr" && /^\d+$/.test(numbers[0] ?? "") && (at < 0 || ASKED?.trim()))
      console.log(JSON.stringify(auditPr(Number(numbers[0]))));
    else if (mode === "prs") auditDuePrs();
    else if (mode === "weekly") repoWide("weekly-audit", "weekly");
    else if (mode === "narrative") repoWide("narrative", "how the code is organised,");
    else throw new Error(USAGE);
  } catch (err) {
    console.error(publicText(err.message, [ROOT]));
    process.exitCode = 1;
  } finally {
    if (tmp) rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  }
}
