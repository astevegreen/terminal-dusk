// Takes one answer and returns the next state. Illegal answers return a typed error and never throw.
//
// An answer to one of a simultaneous pair is kept secret until the other side's is in (simultaneous.ts).
// An answer to a paused program resumes the resolution stack (stack.ts). Once the stack is empty, the
// turn structure moves the game on (turn.ts).
import { copyJson } from "./copy.ts";
import { legalAnswers, pendingFor } from "./decisions.ts";
import { endGame } from "./gameEnd.ts";
import { recordPick } from "./simultaneous.ts";
import { newBudget, resumeStack } from "./stack.ts";
import type { Closing } from "./stack.ts";
import { afterAnswer } from "./turn.ts";
import { otherSide, SIDES } from "./types.ts";
import type { Answer, EngineErrorCode, GameEvent, GameState, Result, Ruleset, Side } from "./types.ts";

type Applied = Result<{ state: GameState; events: GameEvent[] }>;

const fail = (code: EngineErrorCode, message: string): Applied => ({ ok: false, error: { code, message } });

/** JSON with object keys sorted, so equal values match whatever order their keys arrived in. */
const canonical = (value: unknown): string | undefined =>
  JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) // keys are never equal
      : v,
  );

export function apply(ruleset: Ruleset, state: GameState, answer: Answer): Applied {
  if (ruleset.id !== state.meta.ruleset) {
    return fail("rulesetMismatch", "That ruleset is not the one this game started with.");
  }
  if (state.public.status.kind === "over") return fail("gameOver", "The game is already over.");
  if (typeof answer !== "object" || answer === null || !namesSide(answer)) {
    return fail("unknownDecision", "The answer does not name a side.");
  }
  if ("system" in answer) return applySystem(state, answer);
  const decision = state.public.pending.find((d) => d.id === answer.decisionId);
  if (!decision) {
    return state.private[answer.side].picks.some((p) => p.decisionId === answer.decisionId)
      ? fail("alreadyAnswered", "That side has already answered this simultaneous choice.")
      : fail("unknownDecision", "No open decision has that ID.");
  }
  if (decision.side !== answer.side) return fail("wrongSide", "That decision belongs to the other side.");
  const given = canonical(answer.value);
  const value = legalAnswers(ruleset, state, answer.side).find((v) => canonical(v) === given);
  if (!value) return fail("illegalAnswer", "That answer is not one of the legal answers.");

  const next = copyJson(state);
  next.meta.seq += 1;
  const events: GameEvent[] = [];
  let closing: Closing = { who: answer.side, value };
  if (decision.simultaneousGroup !== undefined) {
    const revealed = recordPick(next, decision, decision.simultaneousGroup, value);
    if (!revealed) return { ok: true, value: { state: next, events } };
    closing = { who: "both", values: revealed };
  }
  // One budget for everything this answer runs: the paused program, then any events after it.
  const budget = newBudget(ruleset);
  if (next.public.stack.length > 0) {
    const error = resumeStack(next, closing, events, budget);
    if (error) return { ok: false, error };
    if (next.public.stack.length > 0) return { ok: true, value: { state: next, events } };
  }
  const error = afterAnswer(ruleset, next, closing, events, budget);
  return error ? { ok: false, error } : { ok: true, value: { state: next, events } };
}

/** True when the answer names one side, or is a timeout naming both. */
const namesSide = (answer: Answer): boolean =>
  SIDES.includes(answer.side as Side) || ("system" in answer && answer.system === "timeout" && answer.side === "both");

// Resign and timeout both end the game at once: the other side wins, nothing is left open, and nothing a card left
// behind stays in force, as at the score track's end (gameEnd.ts).
// A timeout is the host's deadline job saying `side` was late, so `side` must be the one being waited for.
// A timeout for "both" is a draw: both sides have a decision waiting (one simultaneous pick neither has made, or two
// waits at once, #616), or the host names in `covered` a side it played for this turn that has nothing waiting
// while the other side is late (#605), or names in `stuck` a late side with a decision waiting that its stand-in
// could not answer (#629; owner, 26 Nov 2026: "Draw on time").
function applySystem(state: GameState, answer: Extract<Answer, { system: string }>): Applied {
  let reason: string;
  if (answer.system === "resign") reason = "resigned";
  else if (answer.system === "timeout") {
    if (!timeoutWaiting(state, answer)) return fail("wrongSide", "The game is not waiting for that side.");
    reason = "timeout";
  } else return fail("notSupported", `The ${String(answer.system)} answer is not supported yet.`);
  const next = copyJson(state);
  next.meta.seq += 1;
  const events: GameEvent[] = [];
  endGame(next, answer.side === "both" ? null : otherSide(answer.side), reason, events);
  return { ok: true, value: { state: next, events } };
}

/** True when the game waits for the side a timeout names (for "both": see applySystem). */
function timeoutWaiting(state: GameState, answer: Extract<Answer, { system: "timeout" }>): boolean {
  if (answer.side !== "both") return pendingFor(state, answer.side) !== null;
  if (bothWaiting(state)) return true;
  if ("stuck" in answer)
    return SIDES.includes(answer.stuck as Side) && pendingFor(state, answer.stuck as Side) !== null;
  return coveredDraw(state, "covered" in answer ? answer.covered : undefined);
}

/**
 * True when both sides have a decision waiting: one simultaneous pick neither has made (a picked side has no
 * pending), or two separate waits at once (#616). Both late at once is a draw (docs/design/core-loop.md).
 */
function bothWaiting(state: GameState): boolean {
  return pendingFor(state, "lio") !== null && pendingFor(state, "sae") !== null;
}

/** True when `covered` is a side with nothing waiting and the other side has a decision waiting. */
function coveredDraw(state: GameState, covered: unknown): boolean {
  if (!SIDES.includes(covered as Side)) return false;
  const side = covered as Side;
  return pendingFor(state, side) === null && pendingFor(state, otherSide(side)) !== null;
}
