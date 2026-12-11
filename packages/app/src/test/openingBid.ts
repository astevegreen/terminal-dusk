// Test helpers (#1073): scripted players who get through the opening before turn 1 without tying its bid for ever.
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { LocalMatch } from "../transport/localMatch.ts";

/**
 * The first of `answers`, except in the opening's bid before turn 1, where LIO takes its highest number and SAE its
 * lowest: two players taking the first answer would bid the same number, and tie, every time.
 */
export function firstOrBid(side: Side, answers: readonly AnswerValue[]): AnswerValue | undefined {
  if (answers[0]?.kind !== "bidContingency") return answers[0];
  return side === "lio" ? answers.at(-1) : answers[0];
}

/** Plays `match` through its opening, each side answering as firstOrBid does, until turn 1's first decision waits. */
export async function playPastOpening(match: Pick<LocalMatch, "transportFor" | "legalAnswers">): Promise<void> {
  const latest = {} as Record<Side, Frame>;
  const stops = (["lio", "sae"] as const).map((side) => match.transportFor(side).subscribe((f) => (latest[side] = f)));
  try {
    for (let n = 0; n < 100; n++) {
      if (latest.lio.view.public.opening === undefined) return;
      const side: Side = latest.lio.decision === null ? "sae" : "lio";
      const frame = latest[side];
      const sent = await match.transportFor(side).submit({
        decisionId: frame.decision!.id,
        expectedSeq: frame.seq,
        value: firstOrBid(side, match.legalAnswers(side))!,
      });
      if (!sent.ok) throw new Error(sent.error.code);
    }
    throw new Error("the opening never ended");
  } finally {
    for (const stop of stops) stop();
  }
}
