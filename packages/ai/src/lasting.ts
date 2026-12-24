// What a card's event leaves in force for the rest of the turn, for the look at a play's event (eventLook.ts): rule
// changes to a card's points (modifiers) and reactions still to come (triggers). A reaction's own worth comes from
// running its steps through the real rules (reactionState), so a kind of step this file has never heard of counts too.
// Reads only the guessed state Medium already made from its view.
import { modifiedOps } from "@terminal-dusk/engine";
import type { ActiveTrigger, CardId, PublicState, reconstruct, Ruleset, Side } from "@terminal-dusk/engine";
import { otherSide } from "./evaluate.ts";
import { playsLeft } from "./safety.ts";
import type { MediumWeights } from "./types.ts";

type Guessed = ReturnType<typeof reconstruct>;

/** The plays `side` can still make this turn: those it owes, as far as its hand goes. */
const playsToCome = (state: Guessed, side: Side): number =>
  Math.min(playsLeft(state.public, side), state.private[side].hand.length);

/** The points the changes in force add to (or take from) `side`'s plays to come, taken as its best cards by points. */
function pointsChanged(ruleset: Ruleset, state: Guessed, side: Side): number {
  const opsOf = (id: CardId): number => ruleset.cards.find((c) => c.id === id)?.ops ?? 0;
  const best = state.private[side].hand.map(opsOf).sort((a, b) => b - a);
  return best
    .slice(0, playsToCome(state, side))
    .reduce((sum, ops) => sum + modifiedOps(ops, state.public.modifiers, side) - ops, 0);
}

/** What the rule changes in force are worth to `side`: its own points gained less the rival's, `point` for each. */
export function modifiersValue(ruleset: Ruleset, state: Guessed, side: Side, weights: MediumWeights): number {
  if (state.public.modifiers.length === 0) return 0;
  const net = pointsChanged(ruleset, state, side) - pointsChanged(ruleset, state, otherSide(side));
  return (weights.point ?? 0) * net;
}

/** How many times `trigger` can still fire this turn: once at the turn's end, or for each play to come it reacts to. */
export function firingsToCome(state: Guessed, trigger: ActiveTrigger): number {
  const { filter } = trigger;
  if (filter?.op === "has" && !state.public.markers.includes(filter.marker)) return 0;
  if (trigger.hook === "turnEnd") return state.public.turnEndFired || filter?.op === "playedBy" ? 0 : 1;
  const plays =
    filter?.op === "playedBy" ? playsToCome(state, filter.side) : playsToCome(state, "lio") + playsToCome(state, "sae");
  return trigger.once === true ? Math.min(1, plays) : plays;
}

/** The answer that starts the reaction in a reactionState. */
export const START_REACTION = { kind: "yesNo", yes: true } as const;

/**
 * `state` waiting to run `trigger`'s steps and nothing else: a program that asks `side` a yes/no first, so that
 * answering it (START_REACTION) runs the reaction by the real rules and the game then waits for the turn's first play.
 * Null when neither side holds a card, as the game would then run on past the reaction.
 */
export function reactionState(state: Guessed, trigger: ActiveTrigger, side: Side): Guessed | null {
  const { lio, sae } = state.private;
  if (lio.hand.length === 0 && sae.hand.length === 0) return null;
  const player = trigger.filter?.op === "playedBy" ? trigger.filter.side : side;
  // The names the engine binds for its steps (triggers.ts); the card is not known yet, so the reaction's own stands in.
  const vars = [
    { name: "player", value: player },
    { name: "turn", value: state.public.turn },
    { name: "card", value: trigger.source },
  ];
  const ask = { op: "choose", who: side, decision: { kind: "yesNo" }, bind: "look" } as const;
  const frame: PublicState["stack"][number] = {
    kind: "program",
    source: trigger.source,
    steps: [ask, ...trigger.do],
    next: 0,
    vars,
    ...(trigger.player === undefined ? {} : { player: trigger.player }),
    ...(trigger.worldFor === undefined ? {} : { worldFor: trigger.worldFor }),
  };
  return {
    ...state,
    public: {
      ...state.public,
      stack: [frame],
      pending: [{ id: "look", side, kind: "yesNo", options: {} }],
      inPlay: [],
      inPlayBy: [],
      triggers: [],
      playsMade: 0,
      turnEndFired: trigger.hook === "turnEnd",
    },
  };
}
