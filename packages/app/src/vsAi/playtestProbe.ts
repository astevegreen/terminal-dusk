// The AI playtest harness's read of the game (packages/app/e2e/playtest/, docs/playtests/README.md). Only a build made
// with VITE_PLAYTEST=1 for the harness has it: there `window.__tdPlaytest` is a read-only getter of a cut-down, frozen
// copy of the human side's latest frame, which the harness logs beside each of a tester's actions and never shows the
// tester. It never holds the whole frame, the other side's frame, the session, a seed or the replay archive (hard rules 2, 3).
// A normal build defines nothing (releaseHome.e2e.ts checks the built app).
import type { Side } from "@terminal-dusk/engine";
import { lineText } from "../eventPresentation.ts";
import type { VsAiSnapshot } from "./session.ts";

/** What the harness reads of the human's side at one moment. */
export type PlaytestTruth = Readonly<{
  /** A game against another player, through the server; false against the AI. */
  online: boolean;
  seq: number;
  turn: number;
  era: string | null;
  score: number | null;
  escalation: number | null;
  status: "active" | "over";
  winner: Side | null;
  reason: string | null;
  /** How many cards the human holds: the human's own hand, never the other side's. */
  handCount: number;
  decisionKind: string | null;
  decisionId: string | null;
  /** The newest line of the human's game log. */
  lastLog: string | null;
}>;

export const PLAYTEST_KEYS: readonly (keyof PlaytestTruth)[] = [
  "online",
  "seq",
  "turn",
  "era",
  "score",
  "escalation",
  "status",
  "winner",
  "reason",
  "handCount",
  "decisionKind",
  "decisionId",
  "lastLog",
];

/** The part of a game session's snapshot the harness reads: the AI game's and the online game's both have it. */
export type PlaytestSnapshot = Pick<VsAiSnapshot, "frame" | "log" | "era">;

/** The harness's copy of a snapshot, or null before the first frame. */
export function playtestTruth(snapshot: PlaytestSnapshot, online = false): PlaytestTruth | null {
  const { frame } = snapshot;
  if (!frame) return null;
  const pub = frame.view.public;
  const over = pub.status.kind === "over" ? pub.status : null;
  const last = snapshot.log.at(-1);
  return Object.freeze({
    online,
    seq: frame.seq,
    turn: pub.turn,
    era: pub.era ?? snapshot.era ?? null,
    score: pub.score ?? null,
    escalation: pub.escalation ?? null,
    status: pub.status.kind,
    winner: over ? over.winner : null,
    reason: over ? over.reason : null,
    handCount: frame.view.mine?.hand.length ?? 0,
    decisionKind: frame.decision?.kind ?? null,
    decisionId: frame.decision?.id ?? null,
    lastLog: last === undefined ? null : lineText(last),
  });
}

const PROBE = "__tdPlaytest";

/**
 * In a harness build, defines `window.__tdPlaytest` as a getter of the latest snapshot's truth and returns the
 * clean-up that removes it; in any other build it does nothing.
 */
export function exposeForPlaytest(read: () => PlaytestSnapshot, online = false): () => void {
  if (import.meta.env.VITE_PLAYTEST !== "1") return () => {};
  Object.defineProperty(globalThis, PROBE, {
    configurable: true,
    enumerable: false,
    get: () => playtestTruth(read(), online),
  });
  return () => {
    Reflect.deleteProperty(globalThis, PROBE);
  };
}
