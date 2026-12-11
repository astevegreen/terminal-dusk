// Test helper (#699): a real first-deck tutorial game, played by fixed choices, seen as the learner's (LIO's) frames.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import { legalAnswers, pendingFor, SIDES, type AnswerValue, type Decision, type Side } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "../firstDeck.ts";
import { hostCreate } from "../hostCreate.ts";
import { hostSubmit } from "../hostSubmit.ts";
import { tutorialConfig } from "../tutorial/config.ts";
import type { Frame, HostResult } from "../types.ts";

const PLACEHOLDER_LESSON = TUTORIAL_LESSONS.find((l) => l.id === "placeholder")!;

/** Picks one of a decision's legal answers. */
export type Picker = (side: Side, decision: Decision, answers: AnswerValue[]) => AnswerValue;

/**
 * Plays each card for its event when it can, else the first legal answer. In the opening's bid before turn 1 (#1073)
 * LIO bids its highest number and SAE its lowest, so the bid never ties for ever; the winner then places second
 * (#1097, Decision (architect)), so the loser places first, as before the winner chose.
 */
export const eventsFirst: Picker = (side, decision, answers) => {
  if (decision.kind === "bidContingency") return (side === "lio" ? answers.at(-1) : answers[0])!;
  if (decision.kind === "openingOrder") return answers.find((a) => a.kind === "openingOrder" && a.place === "second")!;
  return answers.find((a) => a.kind === "playCardAs" && a.as === "event") ?? answers[0]!;
};

/** LIO plays cards for their points and tries the tech race whenever it may; otherwise as eventsFirst. */
export const racingLio: Picker = (side, decision, answers) => {
  if (side !== "lio" || decision.kind === "bidContingency" || decision.kind === "openingOrder")
    return eventsFirst(side, decision, answers);
  const race = answers.find((a) => a.kind === "chooseAction" && a.action === "techRace");
  const points = answers.find((a) => a.kind === "playCardAs" && a.as === "points");
  return race ?? points ?? answers[0]!;
};

/**
 * The learner's frame at each point of `lesson`'s game, from the start, until `limit` answers have been given. By
 * default the placeholder lesson's game, which the slot tests' frames were chosen from (#701 moved it second), from
 * the game seed "s".
 */
export function* learnerFrames(
  pick: Picker = eventsFirst,
  limit = 400,
  lesson: Lesson = PLACEHOLDER_LESSON,
  seed = "s",
): Generator<Frame> {
  const created = hostCreate(firstDeckRuleset, tutorialConfig(lesson, "full"), seed, 0);
  if (!created.ok) throw new Error(created.error.code);
  let host = created.value;
  for (let i = 0; i < limit; i++) {
    yield host.frames.lio;
    const side = SIDES.find((s) => pendingFor(host.secret.state, s) !== null);
    if (side === undefined) return;
    const decision = pendingFor(host.secret.state, side)!;
    const value = pick(side, decision, legalAnswers(firstDeckRuleset, host.secret.state, side));
    const submission = {
      player: host.record.players[side],
      expectedSeq: host.record.seq,
      decisionId: decision.id,
      value,
    };
    const next = hostSubmit(firstDeckRuleset, host.record, host.secret, submission, 0);
    if (!next.ok) throw new Error(next.error.code);
    host = next.value;
  }
}

/** `host` past the opening before turn 1 (#1073), each side answering as eventsFirst does: turn 1 then waits. */
export function pastOpening(host: HostResult): HostResult {
  let now = host;
  while (now.secret.state.public.opening !== undefined) {
    const side = SIDES.find((s) => pendingFor(now.secret.state, s) !== null)!;
    const decision = pendingFor(now.secret.state, side)!;
    const value = eventsFirst(side, decision, legalAnswers(firstDeckRuleset, now.secret.state, side));
    const submission = {
      player: now.record.players[side],
      expectedSeq: now.record.seq,
      decisionId: decision.id,
      value,
    };
    const next = hostSubmit(firstDeckRuleset, now.record, now.secret, submission, 0);
    if (!next.ok) throw new Error(next.error.code);
    now = next.value;
  }
  return now;
}

/** The first learner frame for which `found` holds, or a throw. */
export function learnerFrameWhere(found: (frame: Frame) => boolean, pick: Picker = eventsFirst): Frame {
  for (const frame of learnerFrames(pick)) if (found(frame)) return frame;
  throw new Error("The game never reached that frame.");
}

/** Whether a modifier made by `card` is in force in `frame`. */
export const inForce = (frame: Frame, card: string): boolean =>
  frame.view.public.modifiers.some((m) => m.source === card);
