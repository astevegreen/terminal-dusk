// The `owed <n...>` mode of tools/gemini-audit.mjs: the merged pull requests whose agy audit is owed (CLAUDE.md,
// Finishing, step 5), audited in one agy call instead of one `pr <n>` call each. The pull requests are merged, so
// nothing waits on the answer: each gets its own comment and one line of JSON with the verdict it would have had.
import { NO_API } from "./gemini-api.mjs";
import { ledgerLine, prMaterial } from "./pr-plan.mjs";
import { diffStats } from "./agy.mjs";
import { decide, owedVerdict, railHits, readVerdict, verdictMarker } from "./rails.mjs";
import { comments, pullRequest } from "../github-rest.mjs";
import { fromFork } from "../github-trust.mjs";

const MAX_TOTAL = 200_000;

// One pull request's section of agy's answer: from its "## #<n>" heading to the next one. undefined when it has none.
export function sectionOf(response, n) {
  const heading = new RegExp(String.raw`^## #${n}\b[\s\S]*?(?=^## #\d+|(?![\s\S]))`, "m");
  return heading.exec(response ?? "")?.[0].trim();
}

// Reads each pull request, which must be merged and from this repository, and sets apart those already audited at
// their merge commit (`done`, with their earlier verdict) from those to audit now (`prs`, with diff and rails).
function collect(ids, io) {
  const ghArgs = (args) => io.gh(...args);
  const done = [];
  const prs = [];
  for (const n of ids) {
    const pr = pullRequest(ghArgs, n);
    // The repository is public: a stranger's diff and description never reach agy.
    if (fromFork(pr)) throw new Error(`pull request #${pr.number} is from a fork, so it is not audited`);
    if (!pr.merged) throw new Error(`pull request #${pr.number} is not merged: use \`pr ${n}\` for it`);
    // Who this script posts as is asked only when a comment carries a verdict, as `pr <n>` does.
    const said = comments(ghArgs, n);
    const old = said.some((c) => readVerdict(c.body)) ? owedVerdict(said, pr.mergeCommit, io.me()) : null;
    if (old) {
      done.push({ pr: pr.number, ...old, skipped: true });
      continue;
    }
    const diff = io.gh("pr", "diff", String(n));
    prs.push({ pr, diff, stats: diffStats(diff), hits: railHits(diff) });
  }
  return { done, prs };
}

// io: { gh, ask, post, report, ledger } as gemini-audit.mjs wires them (the tests stand in for each). Returns the
// results, one { pr, verdict, blockers, notes, why, rails } per number, in the order given; a pull request already
// audited at its merge commit gives its earlier verdict with `skipped: true` and costs no agy call.
// asked: the owner's words, for ONE pull request. Words shared by a batch would let a loosening the owner asked for in
// one pull request pass in another, so more than one is refused (`pr` mode has the same check for blank words).
export function auditOwed(numbers, io, { asked = "", dry = false } = {}) {
  if (!numbers.length || !numbers.every((n) => /^\d+$/.test(n))) throw new Error("owed needs pull request numbers");
  const ids = [...new Set(numbers.map(Number))];
  if (asked && !asked.trim()) throw new Error("--asked needs the owner's words");
  if (asked && ids.length > 1)
    throw new Error("--asked goes with one pull request: run owed once for each pull request the words are about");
  const { done, prs } = collect(ids, io);
  if (!prs.length) return done;
  const share = Math.floor(MAX_TOTAL / prs.length);
  const asking = asked.trim() || "No owner's words were given: every loosening counts.";
  const material = prs
    .map(({ pr, diff, hits }) => {
      const rail = hits.length ? `Touches a rail: ${hits.map((h) => h.file).join(", ")}\n\n` : "";
      return `${prMaterial(pr, diff, io.gh, share)}\n${rail}`;
    })
    .join("\n\n---\n\n");
  const hits = prs.flatMap((p) => p.hits);
  const files = prs.flatMap((p) => p.stats.files);
  const what = { kind: "change", files, lines: prs.reduce((sum, p) => sum + p.stats.lines, 0) };
  // Any rail makes it the rail order and keeps the diffs off the Gemini API, as `pr <n>` does (pr-plan.mjs, askOnce).
  const opts = hits.length ? { order: "rail", api: NO_API, deepPaths: hits.map((h) => h.file) } : undefined;
  let answer;
  try {
    answer = {
      ok: true,
      ...io.ask("owed-audit", `${material}\n# What the owner asked for, in their own words\n\n${asking}\n`, what, opts),
    };
  } catch (err) {
    answer = { ok: false, error: err.message, seconds: err.seconds, tokens: err.tokens };
  }
  const results = prs.map(({ pr, hits: rails }) => {
    let review = answer;
    if (answer.ok) {
      const section = sectionOf(answer.response, pr.number);
      review = section
        ? { ...answer, response: section }
        : { ok: false, error: `agy's answer has no section for #${pr.number}` };
    }
    const verdict = decide({ review, rail: rails.length ? review : null, hits: rails });
    const names = rails.map((h) => h.file).join(", ");
    const and = rails.length ? ` and rails (${names})` : "";
    const label = `merged pull request${and}, audited late in one call with ${prs.length} pull request(s)`;
    // The marker makes a later `pr <n>` on this commit reuse the verdict (reusableVerdict); owedAt is what `owed` reads.
    const marked = { sha: pr.headRefOid, owedAt: pr.mergeCommit, ...verdict };
    io.post(
      "pr",
      pr.number,
      [
        verdictMarker(marked),
        review.ok ? io.report(label, review) : `Gemini audit skipped: ${review.error}`,
        `**Verdict: ${verdict.verdict}**: ${verdict.why}.`,
      ].join("\n\n"),
    );
    return { pr: pr.number, ...verdict, rails: rails.map((h) => h.file) };
  });
  // One agy call, one ledger line for each pull request with its own verdict. The call's seconds and tokens are on
  // the first line only, so the quota ledger does not count them once per pull request.
  if (!dry)
    results.forEach((r, k) => {
      const { pr } = prs[k];
      const base = answer.ok ? answer : {};
      const spent = k === 0 ? base : { ...base, seconds: 0, tokens: null };
      io.ledger.append(ledgerLine(pr.number, pr.headRefOid, "owed", r.verdict, spent));
    });
  return ids.map((n) => results.find((r) => r.pr === n) ?? done.find((d) => d.pr === n));
}
