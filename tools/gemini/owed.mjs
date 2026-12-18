// The `owed <n...>` mode of tools/gemini-audit.mjs: the merged pull requests whose agy audit is owed (CLAUDE.md,
// Finishing, step 5), audited in one agy call instead of one `pr <n>` call each. The pull requests are merged, so
// nothing waits on the answer: each gets its own comment and one line of JSON with the verdict it would have had.
import { NO_API } from "./gemini-api.mjs";
import { ledgerLine, prMaterial } from "./pr-plan.mjs";
import { diffStats } from "./agy.mjs";
import { decide, railHits } from "./rails.mjs";
import { pullRequest } from "../github-rest.mjs";
import { fromFork } from "../github-trust.mjs";

const MAX_TOTAL = 200_000;

// One pull request's section of agy's answer: from its "## #<n>" heading to the next one. undefined when it has none.
export function sectionOf(response, n) {
  const heading = new RegExp(String.raw`^## #${n}\b[\s\S]*?(?=^## #\d+|(?![\s\S]))`, "m");
  return heading.exec(response ?? "")?.[0].trim();
}

// io: { gh, ask, post, report, ledger } as gemini-audit.mjs wires them (the tests stand in for each). Returns the
// results, one { pr, verdict, blockers, notes, why, rails } per number, in the order given.
export function auditOwed(numbers, io, { asked = "", dry = false } = {}) {
  if (!numbers.length || !numbers.every((n) => /^\d+$/.test(n))) throw new Error("owed needs pull request numbers");
  const ids = [...new Set(numbers.map(Number))];
  const ghArgs = (args) => io.gh(...args);
  const prs = ids.map((n) => {
    const pr = pullRequest(ghArgs, n);
    // The repository is public: a stranger's diff and description never reach agy.
    if (fromFork(pr)) throw new Error(`pull request #${pr.number} is from a fork, so it is not audited`);
    const diff = io.gh("pr", "diff", String(n));
    return { pr, diff, stats: diffStats(diff), hits: railHits(diff) };
  });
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
    const label = `merged pull request${and}, audited late in one call with ${ids.length} pull request(s)`;
    io.post(
      "pr",
      pr.number,
      [
        review.ok ? io.report(label, review) : `Gemini audit skipped: ${review.error}`,
        `**Verdict: ${verdict.verdict}**: ${verdict.why}.`,
      ].join("\n\n"),
    );
    return { pr: pr.number, ...verdict, rails: rails.map((h) => h.file) };
  });
  // One call, one ledger line, under the first number, with the worst verdict of the lot.
  if (!dry) {
    const worst = ["hold", "fix", "retry", "merge"].find((v) => results.some((r) => r.verdict === v));
    io.ledger.append(ledgerLine(prs[0].pr.number, prs[0].pr.headRefOid, "owed", worst, answer.ok ? answer : {}));
  }
  return results;
}
