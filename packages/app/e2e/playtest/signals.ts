// What a tester's run shows without their words: read from actions.jsonl, where the game server logged the real game
// state ("truth", page.ts readTruth) beside every action.
//  - arc: the step at which each milestone of the whole game was first reached.
//  - stalls: runs of inputs that changed neither the game nor the screen.
//  - noEffect: which inputs changed nothing, most repeated first.
//  - screens: how many steps the tester spent on each screen or dialog.
// Pure functions over plain data, so tests and the round report share them. The debrief's perception check is in
// perception.ts.
import type { PlaytestTruth } from "../../src/vsAi/playtestProbe.ts";
import type { Perception } from "./perception.ts";

/** The state logged beside an action: the page's screen, and the game's (playtestProbe.ts) once a game is on. */
export type Truth = Partial<PlaytestTruth> & {
  inGame?: boolean;
  screen?: string;
  uiHash?: string;
  /** The human's side, read off the screen's "You" chip. */
  side?: "lio" | "sae" | null;
  /** How many changes a planted problem made (plants.ts); absent with no plant. */
  planted?: number;
  /** In the purchase game, how the tester got the Full Game (e2e/buyer/shop.ts); absent before. "paid" is logged from
   *  the payment on, a few seconds before the app can see it, as when a real payment's confirmation is on its way. */
  bought?: "paid" | "gift";
  error?: string;
};

/** One line of actions.jsonl. */
export type Action = {
  step: number;
  tool: string;
  args?: Record<string, unknown>;
  shot?: string | null;
  truth?: Truth | null;
  text?: string;
  reason?: string;
};

export type Arc = Record<string, number | string | boolean | null | undefined>;
export type Stall = { from: number; to: number; length: number; screen: string; inputs: string[] };
export type Signals = {
  arc: Arc;
  inputs: number;
  noEffectInputs: number;
  noEffectShare: number;
  stalls: Stall[];
  noEffect: { input: string; count: number }[];
  screens: Record<string, number>;
  perception?: Perception | null;
};

export const MIN_STALL = 3; // inputs in a row that changed nothing before it counts as a stall

export const INPUTS = new Set(["press", "type_text", "click", "hover", "scroll", "drag"]);

/**
 * What any visible effect of an input changes: the game's step (seq) and waiting decision, and the screen in front
 * with a hash of its text. An input that changes none of them did nothing a player could see.
 */
export function stateKey(t: Truth | null | undefined): string | null {
  if (!t || t.error) return null;
  return JSON.stringify([t.inGame ?? false, t.seq ?? null, t.decisionId ?? null, t.status ?? null, t.screen, t.uiHash]);
}

/** A short label for an input, so repeats of the same one group together. */
export function inputLabel(a: Action): string {
  const on = a.truth?.screen ? ` on ${a.truth.screen}` : "";
  switch (a.tool) {
    case "press":
      return `press ${((a.args?.["keys"] as string[] | undefined) ?? []).join(" ")}${on}`;
    case "type_text": {
      const text = a.args?.["text"];
      return `type "${typeof text === "string" ? text.slice(0, 20) : ""}"${on}`;
    }
    case "scroll":
      return `scroll ${Number(a.args?.["deltaY"]) > 0 ? "down" : "up"}${on}`;
    default:
      return `${a.tool}${on}`;
  }
}

const ESCALATION_CRISIS = 6;
const AFTER_CRISIS = 3;
const both = (t: Truth, p: Truth): boolean => p.inGame === true && t.inGame === true;
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);

/** A crisis: Escalation at its top, the log's crisis line, or a drop of two or more straight to where a crisis leaves it. */
function crisis(t: Truth, p: Truth): boolean {
  if (!t.inGame) return false;
  if (t.escalation === ESCALATION_CRISIS || t.lastLog?.startsWith("Crisis: ")) return true;
  const before = num(p.escalation);
  return p.inGame === true && before !== null && t.escalation === AFTER_CRISIS && before - AFTER_CRISIS >= 2;
}

type Test = (t: Truth, p: Truth) => boolean;
export const MILESTONES: [string, Test][] = [
  ["lobby", (t) => t.screen === "lobby"],
  ["inGame", (t) => t.inGame === true],
  ["onlineGame", (t) => t.inGame === true && t.online === true],
  [
    "firstAnswer",
    (t, p) => both(t, p) && p.decisionId != null && (t.seq ?? 0) > (p.seq ?? 0) && t.decisionId !== p.decisionId,
  ],
  ["firstTurnEnd", (t, p) => both(t, p) && (p.turn ?? 0) >= 1 && (t.turn ?? 0) > (p.turn ?? 0)],
  ["eraChange", (t, p) => both(t, p) && p.era != null && t.era != null && t.era !== p.era],
  ["firstScoring", (t, p) => both(t, p) && num(p.score) !== null && num(t.score) !== null && t.score !== p.score],
  ["firstCrisis", crisis],
  ["checkout", (t) => t.screen === "dialog: Checkout"],
  ["bought", (t) => t.bought !== undefined],
  ["gameOver", (t) => t.inGame === true && t.status === "over"],
];

/** Did the human win: null while the game is on, or when nobody did. */
export function humanWon(t: Truth | null | undefined): boolean | null {
  if (!t?.inGame || t.status !== "over" || !t.winner || !t.side) return null;
  return t.winner === t.side;
}

function arcOf(steps: Action[]): Arc {
  const arc: Arc = {};
  let prev: Truth = {};
  let furthestTurn = 0;
  for (const { step, truth } of steps) {
    const t = truth ?? {};
    for (const [name, test] of MILESTONES) if (arc[name] === undefined && test(t, prev)) arc[name] = step;
    if (t.inGame) furthestTurn = Math.max(furthestTurn, t.turn ?? 0);
    prev = t;
  }
  const last = [...steps].reverse().find((a) => a.truth?.inGame)?.truth ?? null;
  return {
    ...arc,
    furthestTurn,
    finalEra: last?.era ?? null,
    finalScore: last?.score ?? null,
    finalEscalation: last?.escalation ?? null,
    side: last?.side ?? null,
    winner: last?.winner ?? null,
    reason: last?.reason ?? null,
    humanWon: humanWon(last),
  };
}

/** Walks the inputs: which changed nothing, the stalls they made, and the steps per screen. */
function scanInputs(steps: Action[]) {
  const stalls: { from: number; to: number; screen: string; inputs: string[] }[] = [];
  const noEffect = new Map<string, number>();
  const screens: Record<string, number> = {};
  let run: { from: number; to: number; screen: string; inputs: string[] } | null = null;
  let prevKey: string | null = null;
  const closeRun = (): void => {
    if (run && run.inputs.length >= MIN_STALL) stalls.push(run);
    run = null;
  };
  for (const a of steps) {
    const key = stateKey(a.truth);
    const screen = a.truth?.screen ?? (a.truth?.inGame ? "game" : "menu");
    screens[screen] = (screens[screen] ?? 0) + 1;
    const unchanged = prevKey !== null && key === prevKey;
    prevKey = key;
    if (!INPUTS.has(a.tool)) continue;
    if (!unchanged) {
      closeRun();
      continue;
    }
    const label = inputLabel(a);
    noEffect.set(label, (noEffect.get(label) ?? 0) + 1);
    run ??= { from: a.step, to: a.step, screen, inputs: [] };
    run.to = a.step;
    run.inputs.push(label);
  }
  closeRun();
  return { stalls, noEffect, screens };
}

/** Signals from one tester's logged actions (actions.jsonl, parsed), and how the run ended. */
export function computeSignals(actions: Action[], { ended = null }: { ended?: string | null } = {}): Signals {
  const steps = actions.filter((a) => a.truth && !a.truth.error && a.tool !== "quit");
  const arc = arcOf(steps);
  arc["ended"] = arc["gameOver"] === undefined ? ended : "game over";
  const { stalls, noEffect, screens } = scanInputs(steps);
  const inputs = steps.filter((a) => INPUTS.has(a.tool)).length;
  const wasted = [...noEffect.values()].reduce((sum, n) => sum + n, 0);
  return {
    arc,
    inputs,
    noEffectInputs: wasted,
    noEffectShare: inputs ? Math.round((wasted / inputs) * 100) / 100 : 0,
    stalls: stalls.map((r) => ({
      from: r.from,
      to: r.to,
      length: r.inputs.length,
      screen: r.screen,
      inputs: [...new Set(r.inputs)],
    })),
    noEffect: [...noEffect.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([input, count]) => ({ input, count })),
    screens,
  };
}

export const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};
