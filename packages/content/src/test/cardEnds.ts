// Test helper: where a real card ends up once a one-turn game is over, by the way it was used. It proves a
// once-only card (flags.removeAfterEvent) leaves the game whenever its event happens, and is discarded otherwise.
import { apply } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, Decision, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { startCardGame } from "./playCard.ts";
import type { YesAnswers } from "./playCard.ts";

/**
 * How the card is used: its owner plays it for its event or for its points, the rival plays it for its points
 * (its event still runs, before the points), or its owner picks it as the lead card.
 */
export type CardUse = "event" | "points" | "rivalPoints" | "opening";

/** The public piles a finished card can be in. */
type PublicPiles = { public: { removed: readonly CardId[]; discard: readonly CardId[]; inPlay: readonly CardId[] } };

/** Where a card is, from the public piles only: "removed", "discard", "inPlay", or "elsewhere". */
export function placeOf(state: PublicPiles, card: CardId): string {
  if (state.public.removed.includes(card)) return "removed";
  if (state.public.discard.includes(card)) return "discard";
  return state.public.inPlay.includes(card) ? "inPlay" : "elsewhere";
}

const rivalOf = (side: Side): Side => (side === "lio" ? "sae" : "lio");

/** Who uses the card under test and how, and the answers to its own yes/no question. */
type Plan = { id: CardId; use: CardUse; user: Side; yes: YesAnswers };

/**
 * One game's answers: the card under test once, when its user is asked for it, and otherwise filler cards played for
 * their points. `used()` says whether the card has been played.
 */
function scriptFor({ id, use, user, yes }: Plan): { answer: (d: Decision) => AnswerValue; used: () => boolean } {
  const nextFiller: Record<Side, number> = { lio: 1, sae: 1 };
  const filler = (side: Side): CardId => `fill-${side}-${nextFiller[side]++}`;
  let used = false;
  const take = (): CardId => {
    used = true;
    return id;
  };
  const chooseCard = (side: Side): AnswerValue => {
    const mine = side === user && !used && use === "opening";
    return { kind: "chooseCard", card: mine ? take() : filler(side) };
  };
  const playCardAs = (side: Side): AnswerValue => {
    if (side !== user || used || use === "opening") return { kind: "playCardAs", card: filler(side), as: "points" };
    return { kind: "playCardAs", card: take(), as: use === "event" ? "event" : "points" };
  };
  const answer = (d: Decision): AnswerValue => {
    if (d.kind === "chooseCard") return chooseCard(d.side);
    if (d.kind === "playCardAs") return playCardAs(d.side);
    if (d.kind === "rivalEventOrder") return { kind: "rivalEventOrder", event: "before" };
    const said = yes[d.side];
    if (d.kind === "yesNo" && said !== undefined) return { kind: "yesNo", yes: said };
    throw new Error(`unexpected decision ${d.kind}`);
  };
  return { answer, used: () => used };
}

/**
 * Plays first-deck card `id` (the real file) once, used as `use`, in the one-turn card-test game; every other
 * pick and play is a filler card played for its points. `yes` answers the card's own yes/no question, if it asks one.
 * Returns where the card is when the game is over.
 */
export function whereCardEnds(id: CardId, use: CardUse, yes: YesAnswers = {}): string {
  const { ruleset, state: start, owner } = startCardGame(id, {}, use === "rivalPoints" ? "rival" : "owner");
  const script = scriptFor({ id, use, user: use === "rivalPoints" ? rivalOf(owner) : owner, yes });
  let state = start;
  for (let guard = 0; guard < 40 && state.public.status.kind !== "over"; guard++) {
    const d = state.public.pending[0];
    if (!d) throw new Error("the game is waiting for nobody");
    const r = apply(ruleset, state, { decisionId: d.id, side: d.side, value: script.answer(d) });
    if (!r.ok) throw new Error(`answer rejected: ${r.error.code}`);
    state = r.value.state;
  }
  if (!script.used()) throw new Error(`${id} was never used as ${use}`);
  return placeOf(state, id);
}

/**
 * The four tests of a once-only card: it leaves the game (`removed`) whenever its event happens (played for its
 * event, played by the rival for its points, or picked as a lead card), and goes to the discard pile when its
 * own side plays it for its points only.
 */
export function describeOnceOnly(id: CardId, name: string, yes: YesAnswers = {}): void {
  describe(`${id} ${name} is once-only`, () => {
    it("played by its own side for its event, it is removed from the game, not discarded", () => {
      expect(whereCardEnds(id, "event", yes)).toBe("removed");
    });
    it("played by its own side for its points, it goes to the discard pile", () => {
      expect(whereCardEnds(id, "points", yes)).toBe("discard");
    });
    it("played by the rival for its points, its event still runs and it is removed from the game", () => {
      expect(whereCardEnds(id, "rivalPoints", yes)).toBe("removed");
    });
    it("picked as a lead card, it is removed from the game", () => {
      expect(whereCardEnds(id, "opening", yes)).toBe("removed");
    });
  });
}
