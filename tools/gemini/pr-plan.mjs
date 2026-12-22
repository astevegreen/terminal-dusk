// What a pull request audit reads and how: the material agy gets, whether a call is needed at all (a skip, a
// carry-over, the whole pull request or the delta since an earlier verdict), the one call, and the ledger line for it.
// Split from tools/gemini-audit.mjs, which posts the answer.
import { CUT_LINE, NO_API } from "./gemini-api.mjs";
import { carryOver, deltaPreamble, diffStats, pickDepth, skipReason } from "./agy.mjs";
import { railHits } from "./rails.mjs";
import { deltaSince } from "../github-rest.mjs";
import { linkedSpec } from "./spec-text.mjs";

const MAX_DIFF = 200_000;
// The ledger names the repository, since every repo on this PC writes to the one file.
export const REPO = "astevegreen/terminal-dusk";

// The task spec, description and diff of pull request `pr`, as one material file.
export function prMaterial(pr, diff, ghRun, max = MAX_DIFF) {
  const linked = /\b(?:closes|fixes|resolves)\s+#(\d+)/i.exec(pr.body ?? "")?.[1];
  const spec = linked ? linkedSpec(linked, ghRun) : 'No linked task spec (no "Closes #n" in the pull request).\n';
  const cut = diff.length > max ? `${diff.slice(0, max)}\n${CUT_LINE}\n` : diff;
  return `# Task spec\n\n${spec}\n# Pull request #${pr.number}\n\n${pr.body ?? ""}\n\n# Diff\n\n\`\`\`diff\n${cut}\`\`\`\n`;
}

// The rail part of the material: the owner's own words, when they asked for a loosening (`--asked`), so the rail
// question flags only loosening beyond them (tools/gemini/prompts/rail-audit.md).
export const askedFor = (asked) =>
  `# What the owner asked for, in their own words\n\n${asked?.trim() || "No owner's words were given: every loosening counts."}\n\n`;

// The ledger line for one review, written once its verdict is known.
export const ledgerLine = (pr, sha, mode, verdict, answer = {}) => ({
  repo: REPO,
  pr,
  sha,
  mode,
  depth: answer.depth ?? null,
  model: answer.model ?? null,
  passed: (answer.passed ?? []).map((p) => p.model),
  seconds: answer.seconds ?? 0,
  tokens: answer.tokens ?? null,
  verdict,
});

export const deep = (stats) => pickDepth({ kind: "change", ...stats }).depth === "deep";
export const merged = (sha, why, extra = {}) => ({ sha, verdict: "merge", blockers: [], notes: [], why, ...extra });

// What agy reads for this commit: { verdict, mode } when no call is needed (a skip or a carry-over), else
// { diff, stats, hits, mode, preamble, onRail }: the whole pull request, or the delta since `prior` (agy.mjs,
// carryOver). onRail: the whole pull request touches a rail, even when the delta doesn't. stopped: agy once said fix
// or hold on this pull request (rails.mjs, everStopped), so it is never skipped.
export function plan(pr, diff, prior, stopped, ghArgs) {
  const sha = pr.headRefOid;
  const stats = diffStats(diff);
  const hits = railHits(diff);
  const onRail = hits.length > 0;
  const skip = skipReason({ deep: deep(stats), rails: onRail, stopped, author: pr.author?.login ?? "" });
  if (skip) {
    const why = `agy skipped: ${skip}; the reviewer, CI and Sonar still decide`;
    return { mode: "skip", verdict: merged(sha, why, { skipped: true }) };
  }
  const whole = { diff, stats, hits, mode: "full", preamble: "", onRail };
  const delta = prior ? deltaSince(ghArgs, prior.sha, sha) : null;
  if (!delta) return whole;
  const part = { diff: delta.diff, stats: diffStats(delta.diff), hits: railHits(delta.diff) };
  const next = carryOver(prior, part.stats, { deep: deep(part.stats), rails: part.hits.length > 0 });
  if (next.mode === "carry") return { mode: "carry", verdict: merged(sha, next.why, { from: prior.sha }) };
  // A delta that touches a rail gets the whole pull request, so the rail question sees every rail edit together. A
  // delta that touches none needs no rail question: the verdict it builds on is a merge or a fix, and a rail audit
  // that found a loosening would have made it a hold, which is never built on.
  if (next.mode === "delta" && !part.hits.length)
    return { ...part, mode: "delta", preamble: `${deltaPreamble(prior)}\n`, onRail };
  return whole;
}

// One call. On a rail change it also asks the rail question (rail-audit.md, appended), of Gemini's fast models, then
// agy's Opus (agy.mjs, ORDERS.rail); with none of them available it can't run, and the verdict is retry. It never
// goes to the Gemini API, which sees only the diff and the rules files: rails wait for agy (owner, 7 Nov: "Rails wait
// for the PC"). onRail: the pull request touches a rail but this delta doesn't, so it gets the rail order, and no API
// either, without the rail question.
// { ok: true, ...answer } or { ok: false, error, seconds, tokens }.
export function askOnce(ask, material, what, hits, onRail = false) {
  let opts = onRail ? { order: "rail", api: NO_API } : undefined;
  // The rail files make it a deep review, so the by-line says so.
  if (hits.length) opts = { also: "rail-audit", order: "rail", api: NO_API, deepPaths: hits.map((h) => h.file) };
  try {
    return { ok: true, ...ask("pr-audit", material, what, opts) };
  } catch (err) {
    return { ok: false, error: err.message, seconds: err.seconds, tokens: err.tokens };
  }
}
