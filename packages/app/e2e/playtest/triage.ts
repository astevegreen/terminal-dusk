// Triage of a finished round: one `claude -p` on the owner's subscription, run in the repo with Read, Grep and Glob
// only, groups what the testers complained about, checks each group against the code, the design docs and the logged
// game state, and sorts it: real, by-design or tester-limit.
//
//   node e2e/playtest/triage.ts <roundDir> [--model opus] [--timeout-min 20]   (or run.ts --triage, after the round)
//
// The agent never counts. Every complaint gets an id (dossier.ts); the agent groups ids, and this file works out how
// many runs each group came from, and its evidence (tester, step, shot). Output, in the round folder: dossier.json
// (what the agent was given), triage-transcript.jsonl, findings.json and findings.md. A round played with --plant gets
// the plant's recall too (plants.ts); the agent is never told.
import { writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildDossier, clip, loadRound } from "./dossier.ts";
import type { Dossier, LoadedTester } from "./dossier.ts";
import { plantRecall } from "./plants.ts";
import { errorText } from "./protocol.ts";
import { REPO, runClaude } from "./runners/claudeCli.ts";
import type { ClaudeRun } from "./runners/claudeProcess.ts";
import { log, parseDebrief } from "./session.ts";
import { findingsMarkdown } from "./triageReport.ts";
import type { Evidence, Finding, TriageResult } from "./triageReport.ts";

export { buildDossier, loadRound } from "./dossier.ts";
export type { Dossier } from "./dossier.ts";
export { cell, findingsMarkdown } from "./triageReport.ts";

export const VERDICTS = ["real", "by-design", "tester-limit"];
const TOOLS = "Read,Grep,Glob";

export const FINDINGS_SCHEMA = {
  type: "object",
  required: ["findings"],
  additionalProperties: false,
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        required: ["title", "sources", "verdict", "backedBySignals", "signals", "explanation", "code"],
        additionalProperties: false,
        properties: {
          title: { type: "string", description: "the problem, in a player’s terms, one line" },
          sources: { type: "array", items: { type: "string" }, description: "complaint ids from the dossier" },
          verdict: { enum: VERDICTS },
          backedBySignals: { type: "boolean" },
          signals: {
            type: "string",
            description: "which logged signals back it or contradict it; empty when none bear on it",
          },
          explanation: {
            type: "string",
            description: "what the code and the logged state show, two or three sentences",
          },
          code: {
            type: "array",
            items: {
              type: "object",
              required: ["path", "why"],
              additionalProperties: false,
              properties: { path: { type: "string" }, line: { type: "integer" }, why: { type: "string" } },
            },
          },
        },
      },
    },
  },
};

export const TRIAGE_SYSTEM = [
  "You triage the results of an AI playtest of this repository’s game. You can read the repository, and nothing else.",
  "The dossier holds each tester’s run: complaints with ids (their notes while playing, the debrief’s confusing, stuck",
  "and frustrating answers, why they quit), and what the harness logged without their words: the milestones they",
  "reached (arc), stalls (inputs in a row that changed nothing), inputs that did nothing, and the perception check (what",
  "they said about the turn, era, score and Escalation where they stopped, against the logged state). A note’s",
  '"at" is the input it was written beside and the logged state after it. "thinksItWorks" is the tester’s own account',
  "of the rules (how a player wins, what Escalation does, events against points).",
  "",
  "The game’s intended rules are in docs/design/. Its code is under packages/: the rules engine in packages/engine,",
  "cards and scenarios in packages/content, the screen in packages/app/src.",
  "",
  'When the dossier’s "game" is "purchase", the testers were also asked to get the full version, by a pretend card or a',
  "gift code. The card form there (the dialog named Checkout) is the harness’s stand-in, not the game’s: a complaint",
  "about that form alone is a tester-limit. The game’s own offer, pay page, return and restore are its real code.",
  'When it is "online", the testers were already signed in and were also asked to play another player online. That',
  "player is a script: it answers within seconds and picks the first move the game allows, so say nothing of its skill.",
  "",
  "Do this:",
  "1. Group complaints that describe the same problem, across testers. A complaint about nothing wrong (praise, a plan,",
  "   a narration of play) belongs to no group. Groups of one are fine.",
  "2. Check each group against docs/design/ first (is this the intended rule?), then the code and the logged state.",
  "   Find what the player saw and why.",
  "3. Give each group a verdict:",
  "   - real: the game has a problem a player would meet; the code or the screen shows it. A rule the game never",
  "     teaches, so that testers’ thinksItWorks differs from docs/design/, is real.",
  "   - by-design: the game does what docs/design/ means it to, and the complaint is about that choice.",
  "   - tester-limit: the game showed it and the tester missed it, or the tester misread the screen (the perception",
  "     check and the logged state show this), or it comes from playing through a tool rather than as a person.",
  "4. Say whether the logged signals back the group (a stall or no-effect input where the complaint is, a misread",
  "   field) and name them; and cite the code or design doc that settles it, as path and line.",
  "Cite only ids that are in the dossier. Do not count runs; the harness does that from the ids.",
].join("\n");

export function triagePrompt(dossier: Dossier): string {
  return [
    "Here is the round’s dossier, as JSON. Triage it as your instructions say.",
    "",
    JSON.stringify(dossier, null, 1),
  ].join("\n");
}

/** The `claude` arguments for the triage call: the repo, read-only, no hooks or MCP, a JSON answer. */
export function triageArgs({ model, maxTurns = 60 }: { model: string; maxTurns?: number }): string[] {
  return [
    "-p",
    "--model",
    model,
    "--append-system-prompt",
    TRIAGE_SYSTEM,
    "--tools",
    TOOLS,
    "--allowedTools",
    TOOLS,
    "--permission-mode",
    "dontAsk",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--setting-sources",
    "project,local",
    "--settings",
    JSON.stringify({ disableAllHooks: true, autoMemoryEnabled: false }),
    "--json-schema",
    JSON.stringify(FINDINGS_SCHEMA),
    "--max-turns",
    String(maxTurns),
    "--output-format",
    "stream-json",
    "--verbose",
  ];
}

/** Each complaint id in the dossier, with its tester and where it was logged. */
function complaintIndex(dossier: Dossier): Map<string, Evidence> {
  const index = new Map<string, Evidence>();
  for (const t of dossier.testers) {
    for (const c of t.complaints) {
      index.set(c.id, {
        source: c.id,
        tester: t.folder,
        kind: c.kind,
        step: c.step ?? null,
        shot: c.at?.shot ?? null,
        text: c.text,
      });
    }
  }
  return index;
}

type RawFinding = {
  title?: unknown;
  sources?: unknown;
  verdict?: unknown;
  backedBySignals?: unknown;
  signals?: unknown;
  explanation?: unknown;
  code?: unknown;
};
type RawCode = { path?: unknown; line?: unknown; why?: unknown };

const rank = (f: Finding): number[] => [-f.runs, f.backedBySignals ? 0 : 1, f.verdict === "real" ? 0 : 1];
function byRank(a: Finding, b: Finding): number {
  const ra = rank(a);
  const rb = rank(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i]! - rb[i]!;
  return 0;
}

/**
 * The agent's groups, checked and counted: unknown ids dropped (and named in warnings), runs counted from the testers
 * behind the ids, ranked by runs, then by whether signals back it, then real before the rest.
 */
export function normalizeFindings(answer: unknown, dossier: Dossier): TriageResult {
  const index = complaintIndex(dossier);
  const warnings: string[] = [];
  const findings: Finding[] = [];
  const raw = (answer as { findings?: unknown } | null)?.findings;
  for (const f of Array.isArray(raw) ? (raw as RawFinding[]) : []) {
    const title = String(f.title ?? "");
    const sources = Array.isArray(f.sources) ? (f.sources as unknown[]).map(String) : [];
    const known = [...new Set(sources)].filter((id) => {
      if (index.has(id)) return true;
      warnings.push(`"${clip(title, 60)}": unknown complaint id ${id}`);
      return false;
    });
    if (!known.length) {
      warnings.push(`"${clip(title, 60)}": dropped, no known complaint ids`);
      continue;
    }
    const verdict = typeof f.verdict === "string" && VERDICTS.includes(f.verdict) ? f.verdict : null;
    if (!verdict) warnings.push(`"${clip(title, 60)}": unknown verdict ${String(f.verdict)}`);
    const evidence = known.map((id) => index.get(id)!);
    const testers = [...new Set(evidence.map((e) => e.tester))];
    const code = Array.isArray(f.code) ? (f.code as RawCode[]) : [];
    findings.push({
      id: "",
      title,
      verdict,
      runs: testers.length,
      of: dossier.runs,
      testers,
      backedBySignals: f.backedBySignals === true,
      signals: String(f.signals ?? ""),
      explanation: String(f.explanation ?? ""),
      code: code.map((c) => ({
        path: String(c.path),
        line: typeof c.line === "number" ? c.line : null,
        why: String(c.why ?? ""),
      })),
      evidence,
    });
  }
  findings.sort(byRank);
  findings.forEach((f, i) => (f.id = `F${i + 1}`));
  const cited = new Set(findings.flatMap((f) => f.evidence.map((e) => e.source)));
  return {
    runs: dossier.runs,
    findings,
    ungrouped: [...index.keys()].filter((id) => !cited.has(id)).length,
    warnings,
  };
}

/** The agent's JSON answer: the structured output when the CLI gives one, else the JSON in its last text. */
export function triageAnswer(run: Pick<ClaudeRun, "result" | "lastText"> | null | undefined): unknown {
  const r = run?.result;
  if (r?.structured_output && typeof r.structured_output === "object") return r.structured_output;
  return parseDebrief(typeof r?.result === "string" && r.result ? r.result : run?.lastText);
}

/** The plants a round's testers played with, and the most changes each made on any page. */
export function roundPlants(testers: Pick<LoadedTester, "summary">[]): { id: string; planted: number }[] {
  const byId = new Map<string, number>();
  for (const t of testers) {
    const p = t.summary?.plant;
    if (p?.id) byId.set(p.id, Math.max(byId.get(p.id) ?? 0, p.planted ?? 0));
  }
  return [...byId].map(([id, planted]) => ({ id, planted }));
}

/** Triages a round folder; writes dossier.json, findings.json and findings.md there. */
export async function triageRound(roundDir: string, { model = "opus", timeoutMin = 20 } = {}) {
  const loaded = loadRound(roundDir);
  const dossier = buildDossier(loaded);
  writeFileSync(join(roundDir, "dossier.json"), JSON.stringify(dossier, null, 2));
  const complaints = dossier.testers.reduce((n, t) => n + t.complaints.length, 0);
  log(`triage: ${complaints} complaints from ${dossier.runs} runs, ${model}`);
  const run = await runClaude({
    args: triageArgs({ model }),
    prompt: triagePrompt(dossier),
    cwd: REPO,
    transcript: join(roundDir, "triage-transcript.jsonl"),
    timeoutMs: timeoutMin * 60_000,
    checkIsolation: false,
  });
  const answer = triageAnswer(run);
  if (!answer) {
    const why = run.killed ?? run.result?.subtype ?? `exit ${run.code}`;
    throw new Error(`triage gave no JSON answer (${why}); see triage-transcript.jsonl`);
  }
  const result = { model, ...normalizeFindings(answer, dossier), costUsd: run.result?.total_cost_usd ?? null };
  result.plants = roundPlants(loaded.testers).map(({ id, planted }) =>
    plantRecall(id, dossier, result.findings, { planted }),
  );
  writeFileSync(join(roundDir, "findings.json"), JSON.stringify(result, null, 2));
  writeFileSync(join(roundDir, "findings.md"), findingsMarkdown(result, { round: basename(roundDir), model }));
  log(
    `triage done: ${result.findings.length} findings, ${result.warnings.length} warnings: ${join(roundDir, "findings.md")}`,
  );
  return result;
}

const TRIAGE_USAGE = "usage: triage.ts <roundDir> [--model opus] [--timeout-min 20]";
type TriageOptions = { roundDir: string | null; model: string; timeoutMin: number };

function setTriageFlag(opts: TriageOptions, flag: string, v: string | undefined): void {
  if (v === undefined || v.startsWith("--")) throw new Error(`${flag} needs a value`);
  if (flag === "--model") opts.model = v;
  else if (/^\d+$/.test(v) && Number(v) > 0) opts.timeoutMin = Number(v);
  else throw new Error(`--timeout-min must be a whole number above 0 (got "${v}")`);
}

export function parseTriageArgs(argv: string[]): TriageOptions & { roundDir: string } {
  const opts: TriageOptions = { roundDir: null, model: "opus", timeoutMin: 20 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--model" || a === "--timeout-min") setTriageFlag(opts, a, argv[++i]);
    else if (a.startsWith("--")) throw new Error(`Unknown argument: ${a}`);
    else if (opts.roundDir) throw new Error(`One round folder only (got "${opts.roundDir}" and "${a}")`);
    else opts.roundDir = a;
  }
  if (!opts.roundDir) throw new Error(TRIAGE_USAGE);
  return { ...opts, roundDir: opts.roundDir };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const { roundDir, ...opts } = parseTriageArgs(process.argv.slice(2));
    await triageRound(resolve(roundDir), opts);
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : errorText(err)}\n`);
    process.exit(1);
  }
}
