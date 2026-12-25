// A3 (#1162): the rival's hand and the draw pile are guessed only from cards whose era has started.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { SIDES, viewFor } from "@terminal-dusk/engine";
import type { PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { guessHidden } from "./guess.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { unseenCards } from "./unseen.ts";

const rules = FIRST_DECK_RULESET;
const eraOf = new Map(rules.cards.map((card) => [card.id, card.era]));

/** The eras of every card guessed for `view`'s hidden places. */
function guessedEras(view: PlayerView, side: "lio" | "sae", seed: number): Set<string> {
  const guess = guessHidden(rules, view, side, seededRandom(seed));
  return new Set([...guess.opponent.hand, ...guess.secret.deck].map((id) => eraOf.get(id)!));
}

/** `view` as if the game had moved on to `era`, with `deck` cards in the draw pile. */
const inEra = (view: PlayerView, era: string, deck = view.counts.deck): PlayerView => ({
  ...view,
  public: { ...view.public, era },
  counts: { ...view.counts, deck },
});

describe("guessHidden in Era 1 of the six-region game", () => {
  it("guesses only Era 1 cards for the rival's hand and the draw pile", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const state = newSixRegionMapGame(seed);
      for (const side of SIDES) {
        const view = viewFor(state, side);
        expect(view.public.era).toBe("era-1");
        expect([...guessedEras(view, side, seed)]).toEqual(["era-1"]);
      }
    }
  });

  it("gives Medium's Escalation odds the same pool: unseenCards holds Era 1 cards only", () => {
    const view = viewFor(newSixRegionMapGame(2), "lio");
    const pool = unseenCards(rules, view);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every((card) => card.era === "era-1")).toBe(true);
  });
});

describe("guessHidden in a later era", () => {
  it("guesses from the started eras, never one still to come", () => {
    const view = inEra(viewFor(newSixRegionMapGame(3), "sae"), "era-2", 40);
    const eras = guessedEras(view, "sae", 7);
    expect(eras.has("era-2")).toBe(true);
    expect(eras.has("era-3")).toBe(false);
    expect(eras.has("future")).toBe(false);
  });

  it("guesses the future cards once their era has started (2025-2027's last turn)", () => {
    const view = inEra(viewFor(newSixRegionMapGame(3), "lio"), "future", 80);
    expect(guessedEras(view, "lio", 2).has("future")).toBe(true);
  });
});

describe("guessHidden when the started eras cannot fill the hidden places", () => {
  it("adds cards of later eras instead of throwing, and still fills every place", () => {
    const real = viewFor(newSixRegionMapGame(4), "lio");
    // Era 1 has about 30 cards; a draw pile of 60 cannot be dealt from them alone.
    const view = inEra(real, "era-1", 60);
    const guess = guessHidden(rules, view, "lio", seededRandom(1));
    expect(guess.secret.deck).toHaveLength(60);
    expect(guess.opponent.hand).toHaveLength(view.counts.hands.sae);
    expect(new Set([...guess.opponent.hand, ...guess.secret.deck].map((id) => eraOf.get(id))).has("era-2")).toBe(true);
  });

  it("uses every unseen card when the view has no era to go on", () => {
    const real = viewFor(newSixRegionMapGame(4), "lio");
    const view = { ...real, public: { ...real.public, era: "no-such-era" } };
    const seen = new Set([...real.mine!.hand, ...real.public.inPlay, ...real.public.discard, ...real.public.removed]);
    expect(unseenCards(rules, view)).toHaveLength(rules.cards.filter((card) => !seen.has(card.id)).length);
  });
});

// The 1991 to 2027 game's two entries of future cards (#1106): the older ones' list comes before the 2026 ones', so
// each group counts from its own turn. Made-up cards and lists, since no shipped scenario holds the older entry yet.
describe("two entries of future cards", () => {
  const card = (id: string, era: string) => ({ ...rules.cards[0]!, id, era });
  const two = { ...rules, cards: [...rules.cards, card("test-older", "future-early"), card("test-newer", "future")] };
  const viewIn = (era: string): PlayerView => {
    const view = inEra(viewFor(newSixRegionMapGame(3), "lio"), era);
    const map = view.public.map!;
    const lists = map.battlegrounds.flatMap((list) =>
      list.era === "future" ? [{ ...list, era: "future-early" }, list] : [list],
    );
    return { ...view, public: { ...view.public, map: { ...map, battlegrounds: lists } } };
  };
  const made = (era: string) => unseenCards(two, viewIn(era)).filter((c) => c.id.startsWith("test-"));

  it.each([
    ["era-3", []],
    ["future-early", ["test-older"]],
    ["future", ["test-older", "test-newer"]],
  ])("in %s counts %j of them as in the deck", (era, ids) => {
    // A small draw pile, so the started eras fill the hidden places and no later card is added.
    expect(made(era).map((c) => c.id)).toEqual(ids);
  });
});
