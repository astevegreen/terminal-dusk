// What the triage agent reads of a finished round (triage.ts): per tester, its run in numbers and each complaint with
// an id (t2.n14 for a note, t2.stuck.0 for a debrief answer), and what the round's runs agree on. Pure, so tests
// build it from fixtures; loadRound reads a round folder.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Action, Signals, Truth } from "./signals.ts";

const DEBRIEF_LISTS = ["confusing", "stuck", "frustrating"];
const DEBRIEF_TEXTS = ["one_change", "keep_playing_why"];

/** A value a model wrote, as text: a string as it is, nothing as "", and anything else as JSON. */
export function asText(v: unknown): string {
  if (typeof v === "string") return v;
  return v === undefined || v === null ? "" : JSON.stringify(v);
}

export const clip = (s: unknown, n: number): string => {
  const t = asText(s).replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

export function readJson<T = unknown>(file: string): T | null {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
}

export function readJsonl<T = unknown>(file: string): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as T);
}

/** A tester's summary.json, as far as triage reads it. */
export type Summary = {
  model?: string;
  persona?: string;
  ended?: string;
  quitReason?: string | null;
  notes?: { step: number; text: string }[];
  lastTruth?: Truth | null;
  arc?: Signals["arc"];
  debrief?: Record<string, unknown> | null;
  plant?: { id: string; planted?: number };
};
export type LoadedTester = { name: string; summary: Summary | null; signals: Signals | null; actions: Action[] };
export type LoadedRound = {
  round: { arc?: unknown; agreement?: unknown; opts?: { game?: string } };
  testers: LoadedTester[];
};

/** Reads a round folder: round.json, and each tester folder holding a summary.json. */
export function loadRound(roundDir: string): LoadedRound {
  const round = readJson<LoadedRound["round"]>(join(roundDir, "round.json"));
  if (!round) throw new Error(`no round.json in ${roundDir}`);
  const testers = readdirSync(roundDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(roundDir, d.name, "summary.json")))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({
      name,
      summary: readJson<Summary>(join(roundDir, name, "summary.json")),
      signals: readJson<Signals>(join(roundDir, name, "signals.json")),
      actions: readJsonl<Action>(join(roundDir, name, "actions.jsonl")),
    }));
  return { round, testers };
}

/** The logged state an agent needs to check a complaint, without the noise. */
export function brief(t: Truth | null | undefined) {
  if (!t) return null;
  const bought = t.bought ? { bought: t.bought } : {};
  if (!t.inGame) return { inGame: false, screen: t.screen ?? null, ...bought };
  return {
    inGame: true,
    ...(t.online ? { online: true } : {}),
    screen: t.screen ?? null,
    side: t.side ?? null,
    turn: t.turn ?? null,
    era: t.era ?? null,
    score: t.score ?? null,
    escalation: t.escalation ?? null,
    status: t.status ?? null,
    winner: t.winner ?? null,
    reason: t.reason ?? null,
    decisionKind: t.decisionKind ?? null,
    handCount: t.handCount ?? null,
    lastLog: t.lastLog ?? null,
    ...bought,
  };
}

/** The input a note was written beside: the logged action of that step that is not itself a note. */
function actionAt(actions: Action[], step: number) {
  const a = actions.find((x) => x.step === step && x.tool !== "note" && x.tool !== "stall-stop");
  if (!a) return null;
  return { tool: a.tool, args: a.args ?? undefined, shot: a.shot ?? null, truth: brief(a.truth) };
}

export type Complaint = {
  id: string;
  kind: string;
  step?: number;
  text: string;
  at?: ReturnType<typeof actionAt>;
};
export type DossierTester = {
  id: string;
  folder: string;
  model: string | null;
  persona: string | null;
  ended: string | null;
  keepPlaying: unknown;
  rating: unknown;
  understood: string | null;
  /** The debrief's "how_you_think_it_works": the tester's own account of the rules, to set against docs/design/. */
  thinksItWorks: unknown;
  arc: unknown;
  stalls: unknown[];
  noEffect: unknown[];
  perception?: { fields?: Record<string, { match: boolean | null }> } | null;
  lastState: ReturnType<typeof brief>;
  complaints: Complaint[];
};
export type Dossier = {
  runs: number;
  /** The round's --game (games.ts). */
  game: string | null;
  arc: unknown;
  agreement: unknown;
  testers: DossierTester[];
};

function complaintsOf(id: string, t: LoadedTester): Complaint[] {
  const s = t.summary ?? {};
  const d = s.debrief ?? {};
  const complaints: Complaint[] = [];
  for (const n of s.notes ?? []) {
    complaints.push({
      id: `${id}.n${n.step}`,
      kind: "note",
      step: n.step,
      text: clip(n.text, 400),
      at: actionAt(t.actions, n.step),
    });
  }
  for (const key of DEBRIEF_LISTS) {
    const list = d[key];
    if (Array.isArray(list))
      list.forEach((text, k) => complaints.push({ id: `${id}.${key}.${k}`, kind: key, text: clip(text, 400) }));
  }
  for (const key of DEBRIEF_TEXTS)
    if (d[key]) complaints.push({ id: `${id}.${key}`, kind: key, text: clip(d[key], 400) });
  if (s.quitReason) complaints.push({ id: `${id}.quit`, kind: "quit", text: clip(s.quitReason, 400) });
  return complaints;
}

/** What the agent reads: per tester, its run in numbers and each complaint with an id. */
export function buildDossier({ round, testers }: LoadedRound): Dossier {
  const out = testers.map((t, i): DossierTester => {
    const id = `t${i + 1}`;
    const s = t.summary ?? {};
    const d = s.debrief ?? {};
    return {
      id,
      folder: t.name,
      model: s.model ?? null,
      persona: s.persona ?? null,
      ended: s.ended ?? null,
      keepPlaying: d["keep_playing"] ?? null,
      rating: d["rating"] ?? null,
      understood: d["what_the_game_is"] ? clip(d["what_the_game_is"], 300) : null,
      thinksItWorks: d["how_you_think_it_works"] ?? null,
      arc: t.signals?.arc ?? s.arc ?? null,
      stalls: (t.signals?.stalls ?? []).slice(0, 8),
      noEffect: (t.signals?.noEffect ?? []).slice(0, 8),
      perception: (t.signals?.perception as DossierTester["perception"]) ?? null,
      lastState: brief(s.lastTruth),
      complaints: complaintsOf(id, t),
    };
  });
  return {
    runs: out.length,
    game: round.opts?.game ?? null,
    arc: round.arc ?? null,
    agreement: round.agreement ?? null,
    testers: out,
  };
}
