// Pending decisions: building them, finding the one a side must answer, and listing its legal answers.
import { affordable, realignTargets } from "./influence.ts";
import { otherSide, SIDES } from "./types.ts";
import type {
  AnswerValue,
  CardDef,
  CardId,
  CountryId,
  Decision,
  DecisionKind,
  DecisionOptions,
  GameState,
  PlaceOptions,
  PlaceRule,
  PlayUse,
  PlayUses,
  PointsAction,
  Ruleset,
  Side,
} from "./types.ts";

/**
 * The uses a play allows (docs/design/core-loop.md, "Playing a card"): your own card or a neutral card
 * for its event or its points; a rival's card for its points only (its event still happens, see turn.ts).
 * A neutral card played for its points has no event.
 */
const playUses = (): PlayUses => ({ own: ["event", "points"], rival: ["points"], neutral: ["event", "points"] });

/** Whose card `card` is, seen from `side`. */
export function whoseCard(card: CardDef | undefined, side: Side): keyof PlayUses {
  if (card === undefined || card.affiliation === "neutral") return "neutral";
  return card.affiliation === side ? "own" : "rival";
}

/**
 * The kinds of decision whose options follow from the kind alone: all but a discard pick (newDiscardDecision),
 * a placing (newPlaceDecision), the action menu (newActionDecision) and a realignment (newRealignDecision).
 */
type PlainKind = Exclude<DecisionKind, "discardCards" | "placeInfluence" | "chooseAction" | "realign">;

/**
 * What a decision of `kind` allows, said without card IDs: a yes/no, a rivalEventOrder or an openingOrder has no
 * options; the opening pick is any card in your hand, neutral ones too; a play, the extra play too, is any card in
 * your hand, used as its kind of card allows; the opening's bid is any number left in your own Contingency deck.
 */
function optionsFor(kind: PlainKind): DecisionOptions {
  switch (kind) {
    case "yesNo":
    case "rivalEventOrder":
    case "openingOrder":
      return {};
    case "chooseCard":
      return { from: "hand" };
    case "playCardAs":
    case "extraPlay":
      return { from: "hand", uses: playUses() };
    case "bidContingency":
      return { from: "contingency" };
  }
}

/** A new decision. Its ID comes from `seq`, which rises with every change, so IDs never repeat. */
export function newDecision(seq: number, side: Side, kind: PlainKind): Decision {
  return { id: `d${seq}`, side, kind, options: optionsFor(kind) };
}

/**
 * A new discard pick: `side` picks `count` cards to discard from its own hand ("hand") or the rival's
 * ("rivalHand"). Its ID comes from `seq`, as for newDecision. The options never list the cards.
 */
export function newDiscardDecision(seq: number, side: Side, from: "hand" | "rivalHand", count: number): Decision {
  return { id: `d${seq}`, side, kind: "discardCards", options: { from, count } };
}

/**
 * A new placing: `side` places one influence, with `points` left to spend, in one of `countries` (the list
 * fixed when the play started), under `rule`, whose keys are there only when set. Its ID comes from `seq`, as for
 * newDecision.
 */
export function newPlaceDecision(
  seq: number,
  side: Side,
  points: number,
  countries: CountryId[],
  rule: PlaceRule = {},
): Decision {
  const options: PlaceOptions = { points, countries };
  if (rule.flatCost === true) options.flatCost = true;
  if (rule.oncePerCountry === true) options.oncePerCountry = true;
  return { id: `d${seq}`, side, kind: "placeInfluence", options };
}

/**
 * A new action menu (R16b, R16c): `side` picks which of `actions` all its `points` go to, an intervention going
 * to one of `targets`. Its ID comes from `seq`, as for newDecision.
 */
export function newActionDecision(
  seq: number,
  side: Side,
  points: number,
  actions: PointsAction[],
  targets: CountryId[],
): Decision {
  return { id: `d${seq}`, side, kind: "chooseAction", options: { points, actions, targets } };
}

/**
 * A new realignment attempt (R16c): `side` picks one of `targets` with `attempts` left, this one included. Its ID
 * comes from `seq`, as for newDecision.
 */
export function newRealignDecision(seq: number, side: Side, attempts: number, targets: CountryId[]): Decision {
  return { id: `d${seq}`, side, kind: "realign", options: { attempts, targets } };
}

/** A new simultaneous group: one decision per side, in SIDES order, sharing the group `g<seq>`. */
export function newGroup(seq: number, kind: PlainKind): Decision[] {
  return SIDES.map((side) => ({
    id: `d${seq}-${side}`,
    side,
    kind,
    options: optionsFor(kind),
    simultaneousGroup: `g${seq}`,
  }));
}

/** The decision `side` must answer, or null. */
export function pendingFor(state: GameState, side: Side): Decision | null {
  return state.public.pending.find((d) => d.side === side) ?? null;
}

/** The finite list of answers `side` may give. Empty if nothing is pending or the ruleset is not the game's. */
export function legalAnswers(ruleset: Ruleset, state: GameState, side: Side): AnswerValue[] {
  if (ruleset.id !== state.meta.ruleset) return [];
  const decision = pendingFor(state, side);
  if (!decision) return [];
  switch (decision.kind) {
    case "yesNo":
      return [
        { kind: "yesNo", yes: true },
        { kind: "yesNo", yes: false },
      ];
    case "rivalEventOrder":
      return [
        { kind: "rivalEventOrder", event: "before" },
        { kind: "rivalEventOrder", event: "after" },
      ];
    case "chooseCard":
      return state.private[side].hand.map((card) => ({ kind: "chooseCard", card }));
    case "playCardAs":
      return plays(ruleset, state, side);
    case "extraPlay":
      // An ordinary play, or none (owner: "Optional full play").
      return [...plays(ruleset, state, side), { kind: "pass" }];
    case "discardCards": {
      const { options } = decision;
      if (!("count" in options)) return [];
      const hand = state.private[options.from === "hand" ? side : otherSide(side)].hand;
      return setsOf(hand, options.count).map((cards) => ({ kind: "discardCards", cards }));
    }
    case "bidContingency":
      return legalBids(state, side);
    case "openingOrder":
      return [
        { kind: "openingOrder", place: "first" },
        { kind: "openingOrder", place: "second" },
      ];
    case "placeInfluence": {
      const { options } = decision;
      if (!("countries" in options)) return [];
      if (state.public.opening !== undefined) return legalOpeningPlacements(decision);
      const countries = affordable(state.public, side, options.countries, options.points, options.flatCost);
      return countries.map((country) => ({ kind: "placeInfluence", country }));
    }
    case "chooseAction": {
      const { options } = decision;
      if (!("actions" in options)) return [];
      // In menu order; an intervention is one answer per country open to it.
      return options.actions.flatMap((action): AnswerValue[] =>
        action === "intervene"
          ? options.targets.map((country) => ({ kind: "chooseAction", action, country }))
          : [{ kind: "chooseAction", action }],
      );
    }
    case "realign": {
      const { options } = decision;
      if (!("attempts" in options)) return [];
      const now = realignTargets(state.public, side);
      const countries = options.targets.filter((c) => now.includes(c));
      // The side may always stop instead (owner, 26 Oct, #317 review): `country` null.
      return [...countries, null].map((country) => ({ kind: "realign", country }));
    }
  }
}

/** The opening's legal bids for `side` (opening.ts): each number left in its own Contingency deck, once, lowest first. */
const legalBids = (state: GameState, side: Side): AnswerValue[] =>
  [...new Set(state.public.contingency[side].left)]
    .sort((a, b) => a - b)
    .map((value) => ({ kind: "bidContingency", value }));

/**
 * The legal answers to one of the opening's placings (opening.ts): every country in its list while a point is left.
 * In the opening an influence always costs 1, wherever on the list, so every point is spent.
 */
const legalOpeningPlacements = (decision: Decision): AnswerValue[] =>
  "countries" in decision.options && decision.options.points >= 1
    ? decision.options.countries.map((country) => ({ kind: "placeInfluence", country }))
    : [];

/** Every play `side` may make: each card in its hand, for each use its kind of card allows. */
function plays(ruleset: Ruleset, state: GameState, side: Side): AnswerValue[] {
  const uses = playUses();
  return state.private[side].hand.flatMap((card) =>
    uses[whoseCard(cardOf(ruleset, card), side)].map((as: PlayUse) => ({ kind: "playCardAs" as const, card, as })),
  );
}

/**
 * Every set of `count` different cards from `cards`, each set in the list's order, the sets in order of
 * position (the first card's place, then the second's, and so on).
 */
function setsOf(cards: readonly CardId[], count: number): CardId[][] {
  if (count === 0) return [[]];
  return cards.flatMap((card, i) => setsOf(cards.slice(i + 1), count - 1).map((rest) => [card, ...rest]));
}

const cardOf = (ruleset: Ruleset, id: string): CardDef | undefined => ruleset.cards.find((card) => card.id === id);
