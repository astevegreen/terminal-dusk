// A round's signals across its testers (signals.ts reads each one's): how many reached each milestone, and what two
// or more runs agree on. Free-text complaints are grouped by the triage step, not here.
import { MILESTONES, median } from "./signals.ts";
import type { Arc, Stall } from "./signals.ts";

/** What a round sum reads of a run: its signals, or its summary, which carries the arc and a stall count. */
export type RunSignals = {
  arc?: Arc;
  noEffectShare?: number;
  stalls?: Stall[] | number;
  noEffect?: { input: string; count: number }[];
  perception?: { fields?: Record<string, { match: boolean | null }> } | null;
  debrief?: Record<string, unknown> | null;
};

export type Reach = { testers: number; of: number; medianStep: number | null };
export type RoundArc = {
  reached: Record<string, Reach>;
  furthestTurn: { median: number | null; max: number };
  noEffectShare: { median: number | null };
  stalls: number;
};

const stallCount = (s: RunSignals): number => (typeof s.stalls === "number" ? s.stalls : (s.stalls?.length ?? 0));
const turnOf = (s: RunSignals): number => (typeof s.arc?.["furthestTurn"] === "number" ? s.arc["furthestTurn"] : 0);

/** Across a round's testers: how many reached each milestone, and the median step at which they did. */
export function roundArc(signalsList: (RunSignals | null | undefined)[]): RoundArc {
  const list = signalsList.filter((s): s is RunSignals => !!s);
  const reached: Record<string, Reach> = {};
  for (const [name] of MILESTONES) {
    const steps = list.map((s) => s.arc?.[name]).filter((v): v is number => typeof v === "number");
    reached[name] = { testers: steps.length, of: list.length, medianStep: median(steps) };
  }
  return {
    reached,
    furthestTurn: { median: median(list.map(turnOf)), max: Math.max(0, ...list.map(turnOf)) },
    noEffectShare: { median: median(list.map((s) => s.noEffectShare ?? 0)) },
    stalls: list.reduce((n, s) => n + stallCount(s), 0),
  };
}

export const MIN_AGREE = 2; // runs that must share a signal before it counts as agreement

/** Each key that `keysOf` gives for at least MIN_AGREE runs, with how many runs gave it, most first. */
function shared(list: RunSignals[], keysOf: (s: RunSignals) => string[]): { key: string; runs: number }[] {
  const runs = new Map<string, number>();
  for (const s of list) for (const k of new Set(keysOf(s))) runs.set(k, (runs.get(k) ?? 0) + 1);
  return [...runs.entries()]
    .filter(([, n]) => n >= MIN_AGREE)
    .sort((a, b) => b[1] - a[1])
    .map(([key, n]) => ({ key, runs: n }));
}

const tally = (values: unknown[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const v of values) if (v !== undefined && v !== null && v !== "") out[String(v)] = (out[String(v)] ?? 0) + 1;
  return out;
};

/**
 * What a round's runs agree on: no-effect inputs and stall screens that more than one run hit, how often each field
 * of the perception check was misread, and how the runs ended, who won and whether they would keep playing.
 */
export function roundAgreement(list: (RunSignals | null | undefined)[]) {
  const runs = list.filter((s): s is RunSignals => !!s);
  const misread: Record<string, { wrong: number; answered: number }> = {};
  for (const s of runs) {
    for (const [field, v] of Object.entries(s.perception?.fields ?? {})) {
      if (v.match === null) continue;
      const m = (misread[field] ??= { wrong: 0, answered: 0 });
      m.answered++;
      if (!v.match) m.wrong++;
    }
  }
  const stalls = (s: RunSignals): Stall[] => (Array.isArray(s.stalls) ? s.stalls : []);
  return {
    runs: runs.length,
    noEffect: shared(runs, (s) => (s.noEffect ?? []).map((n) => n.input)).map(({ key, runs: n }) => ({
      input: key,
      runs: n,
    })),
    stallScreens: shared(runs, (s) => stalls(s).map((st) => st.screen)).map(({ key, runs: n }) => ({
      screen: key,
      runs: n,
    })),
    misread,
    ended: tally(runs.map((s) => s.arc?.["ended"])),
    humanWon: tally(runs.map((s) => s.arc?.["humanWon"])),
    keepPlaying: tally(runs.map((s) => s.debrief?.["keep_playing"])),
  };
}

export type RoundAgreement = ReturnType<typeof roundAgreement>;
