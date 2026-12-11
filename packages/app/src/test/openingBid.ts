// Test helpers (#1073): scripted players who get through the opening before turn 1 without tying its bid for ever.
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { LocalMatch, LocalMove } from "../transport/localMatch.ts";

/**
 * The first of `answers`, except in the opening's bid before turn 1, where LIO takes its highest number and SAE its
 * lowest: two players taking the first answer would bid the same number, and tie, every time. The bid's winner places
 * second (#1097), so the loser places first, as before the winner chose.
 */
export function firstOrBid(side: Side, answers: readonly AnswerValue[]): AnswerValue | undefined {
  if (answers[0]?.kind === "openingOrder")
    return answers.find((a) => a.kind === "openingOrder" && a.place === "second");
  if (answers[0]?.kind !== "bidContingency") return answers[0];
  return side === "lio" ? answers.at(-1) : answers[0];
}

/** The frame `viewer` holds now in `match`. */
function frameOf(match: LocalMatch, viewer: Side): Frame {
  let frame: Frame | null = null;
  match.transportFor(viewer).subscribe((f) => (frame = f))();
  return frame!;
}

/**
 * The opening's moves before turn 1 in the match `make` makes, each side answering as firstOrBid does, found at once
 * (no waiting): each move is found on a fresh match that has restored the moves before it. Restoring them on a new
 * match puts it at turn 1's first decision.
 */
export function openingMoves(make: () => LocalMatch): LocalMove[] {
  const moves: LocalMove[] = [];
  for (let n = 0; n < 100; n++) {
    const match = make();
    const restored = match.restore(moves);
    if (!restored.ok) throw new Error(restored.error.code);
    const lio = frameOf(match, "lio");
    if (lio.view.public.opening === undefined) return moves;
    const side: Side = lio.decision === null ? "sae" : "lio";
    const frame = side === "lio" ? lio : frameOf(match, "sae");
    const value = firstOrBid(side, match.legalAnswers(side))!;
    moves.push({ side, decisionId: frame.decision!.id, expectedSeq: frame.seq, value });
  }
  throw new Error("the opening never ended");
}

/** Plays `match` through its opening, each side answering as firstOrBid does, until turn 1's first decision waits. */
export async function playPastOpening(match: Pick<LocalMatch, "transportFor" | "legalAnswers">): Promise<void> {
  const latest = {} as Record<Side, Frame>;
  const stops = (["lio", "sae"] as const).map((side) => match.transportFor(side).subscribe((f) => (latest[side] = f)));
  // Each answer waits for the one before it, so the opening is played one recursive step at a time.
  const step = async (n: number): Promise<void> => {
    if (latest.lio.view.public.opening === undefined) return;
    if (n === 100) throw new Error("the opening never ended");
    const side: Side = latest.lio.decision === null ? "sae" : "lio";
    const frame = latest[side];
    const sent = await match.transportFor(side).submit({
      decisionId: frame.decision!.id,
      expectedSeq: frame.seq,
      value: firstOrBid(side, match.legalAnswers(side))!,
    });
    if (!sent.ok) throw new Error(sent.error.code);
    return step(n + 1);
  };
  try {
    await step(0);
  } finally {
    for (const stop of stops) stop();
  }
}
