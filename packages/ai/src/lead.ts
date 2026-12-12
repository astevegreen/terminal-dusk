// Medium's lead card (#1132): a lead card is played for its event only, its action points unspent
// (docs/design/core-loop.md, "Lead cards are events only"), and a rival's card led runs as the rival's event. So a lead
// is worth what its event does to the board: a look one event deep, on Medium's own guess of what it cannot see.
import { apply, legalAnswers, reconstruct } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, DecisionKind, HiddenPart, PlayerView, Ruleset, Side } from "@terminal-dusk/engine";
import { boardValue, otherSide } from "./evaluate.ts";
import { withRivalPick } from "./guess.ts";
import { GAME_END } from "./medium.ts";
import type { MediumWeights } from "./types.ts";

/** The state reconstruct() makes from a view (the name GameState stays with the engine and host, hard rule 2). */
type Guessed = ReturnType<typeof reconstruct>;

/** Decisions that come after the lead cards' events: the turn's card plays, or the next turn's lead cards. */
const AFTER_EVENTS: ReadonlySet<DecisionKind> = new Set(["playCardAs", "extraPlay", "chooseCard"]);
/** A look still going after this many answers stops and is valued where it is (no event asks for nearly this many). */
const STEP_CAP = 40;
/** At most this many answers are tried for one decision inside an event (a discard can list many sets of cards). */
const TRIED_CAP = 60;

/** How far the score track leans towards `side` (it runs from LIO's end, negative, to SAE's, positive). */
const scoreLean = (state: Guessed, side: Side): number => {
  const score = state.public.score ?? 0;
  return side === "lio" ? -score : score;
};

/**
 * What `state` is worth to `side`: ±GAME_END for a finished game won or lost (0 drawn), otherwise its board
 * (boardValue) plus where the score track stands for it, in region points, so an event that moves the track counts.
 */
function worth(state: Guessed, side: Side, weights: MediumWeights): number {
  const { status } = state.public;
  if (status.kind === "over") {
    if (status.winner === null) return 0;
    return status.winner === side ? GAME_END : -GAME_END;
  }
  return boardValue(state.public, side, weights) + weights.region * scoreLean(state, side);
}

/**
 * `state` once the lead cards' events have run: each choice inside them (where to place, which action, yes or no) is
 * answered by the side it goes to with the answer that leaves the state worth most to that side, one step deep
 * (worth). `rivalLead`, when given, is answered for the rival if its lead card is still to pick. Stops at the turn's
 * card plays, at the game's end, or after STEP_CAP answers.
 */
function settle(
  ruleset: Ruleset,
  start: Guessed,
  rivalLead: AnswerValue | null,
  rival: Side,
  weights: MediumWeights,
): Guessed {
  let state = start;
  for (let step = 0; step < STEP_CAP && state.public.status.kind === "active"; step++) {
    const decision = state.public.pending[0];
    if (decision === undefined) break;
    const isRivalLead = decision.kind === "chooseCard" && decision.side === rival && rivalLead !== null;
    if (AFTER_EVENTS.has(decision.kind) && !isRivalLead) break;
    const tried = isRivalLead ? [rivalLead] : legalAnswers(ruleset, state, decision.side).slice(0, TRIED_CAP);
    const best = bestAfter(ruleset, state, decision.id, decision.side, tried, weights);
    if (best === null) break;
    state = best;
  }
  return state;
}

/** The state after the one of `tried` that leaves it worth most to `side` (the first on a tie); null if none applies. */
function bestAfter(
  ruleset: Ruleset,
  state: Guessed,
  decisionId: string,
  side: Side,
  tried: readonly AnswerValue[],
  weights: MediumWeights,
): Guessed | null {
  let best: Guessed | null = null;
  let bestWorth = -Infinity;
  for (const value of tried) {
    const applied = apply(ruleset, state, { decisionId, side, value });
    if (!applied.ok) continue;
    const after = worth(applied.value.state, side, weights);
    if (after > bestWorth) {
      best = applied.value.state;
      bestWorth = after;
    }
  }
  return best;
}

/**
 * For each of `side`'s lead cards, what leading it is worth: how much better (or, below 0, worse) the state is for
 * `side` once both lead cards' events have run (settle) than before. Read on one guess: `hidden`, plus the rival's
 * lead card guessed from its guessed hand, whether it has picked already (withRivalPick) or not yet. Every card faces
 * the same guess, so only the difference its own event makes tells them apart. Anything else gets 0.
 */
export function leadValues(
  ruleset: Ruleset,
  view: PlayerView,
  hidden: HiddenPart,
  side: Side,
  weights: MediumWeights,
  random: () => number,
): (answer: AnswerValue) => number {
  const rival = otherSide(side);
  const state = reconstruct(view, withRivalPick(hidden, view, side, random));
  const pending = state.public.pending.find((d) => d.side === side);
  const hand = hidden.opponent.hand;
  const guessed: CardId | undefined = hand[Math.floor(random() * hand.length)];
  const rivalLead: AnswerValue | null = guessed === undefined ? null : { kind: "chooseCard", card: guessed };
  const before = worth(state, side, weights);
  return (answer) => {
    if (pending === undefined || answer.kind !== "chooseCard") return 0;
    const applied = apply(ruleset, state, { decisionId: pending.id, side, value: answer });
    if (!applied.ok) return -Infinity;
    return worth(settle(ruleset, applied.value.state, rivalLead, rival, weights), side, weights) - before;
  };
}
