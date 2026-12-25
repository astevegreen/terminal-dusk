// Medium scores a middle placement of a spend from another one instead of asking the rules about each (#1106): which
// placements those are, and that every score is the very number the rules give.
import * as engine from "@terminal-dusk/engine";
import { legalAnswers, placementCost } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import type { PlaceOptions, PublicState, Side } from "@terminal-dusk/engine";
import { describe, expect, it, vi } from "vitest";
import { afterValue, placementValues } from "./medium.ts";
import { isMiddlePlacement } from "./middlePlacement.ts";
import { seededRandom } from "./random.ts";
import { newFirstDeckMapGame, newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { once, WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

vi.mock("@terminal-dusk/engine", async (load) => {
  const real = await load<typeof engine>();
  return { ...real, apply: vi.fn(real.apply) };
});
const apply = vi.mocked(engine.apply);
const rules = FIRST_DECK_RULESET;

/** Every state that waits on a placement in whole games of both maps, played by Easy. */
const placing = once((): TestState[] => {
  const found: TestState[] = [];
  for (const start of [1, 2].flatMap((seed) => [newFirstDeckMapGame(seed), newSixRegionMapGame(seed)])) {
    playEasy(rules, start, EASY_WEIGHTS, seededRandom(9), {
      applied: (_before, after) => {
        if (after.public.pending.some((d) => d.kind === "placeInfluence")) found.push(after);
      },
    });
  }
  return found;
});

/** The placement `state` waits on: who places, under what options. */
function waiting(state: TestState): { side: Side; options: PlaceOptions } {
  const decision = state.public.pending.find((d) => d.kind === "placeInfluence")!;
  return { side: decision.side, options: decision.options as PlaceOptions };
}

/** Each score placementValues gives in `state` beside the one the rules give, and how many of them were middle ones. */
function compare(state: TestState, weights = MEDIUM_WEIGHTS): number {
  const { side, options } = waiting(state);
  const legal = legalAnswers(rules, state, side);
  const long = legal.map((answer) => afterValue(rules, state, side, answer, weights, 0));
  expect(placementValues(rules, state, side, weights)).toEqual(long);
  return legal.filter((a) => a.kind === "placeInfluence" && isMiddlePlacement(state.public, side, options, a.country))
    .length;
}

describe("placementValues", () => {
  it(
    "gives every placement of whole games the very score that applying it gives, at Medium's and Hard's weights",
    () => {
      let middle = 0;
      for (const state of placing()) middle += compare(state) + compare(state, HARD_WEIGHTS);
      expect(middle).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "does so when the placement is the first to record that the side had a country to intervene in",
    () => {
      let middle = 0;
      for (const state of placing()) {
        const turn = state.public.credibilityTurn;
        if (turn === undefined) continue;
        const bare = { ...turn, answered: [], target: [], excused: [] };
        middle += compare({ ...state, public: { ...state.public, credibilityTurn: bare } });
      }
      expect(middle).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );

  it.each([{ flatCost: true }, { oncePerCountry: true }])(
    "does so under a card's own placing rule %o, with a country the rival controls",
    (rule) => {
      const state = placing().find((s) => waiting(s).options.points >= 2)!;
      const { side, options } = waiting(state);
      const rival = side === "lio" ? "sae" : "lio";
      const influence = state.public.influence!.map((e) =>
        e.country === options.countries[0] ? { ...e, [side]: 0, [rival]: 9 } : e,
      );
      const pending = state.public.pending.map((d) =>
        d.kind === "placeInfluence" ? { ...d, options: { ...d.options, ...rule } } : d,
      ) as typeof state.public.pending;
      expect(compare({ ...state, public: { ...state.public, influence, pending } })).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "asks the rules once for all the middle placements of a spend",
    () => {
      const state = placing().find((s) => waiting(s).options.points >= 2)!;
      const { side, options } = waiting(state);
      apply.mockClear();
      placementValues(rules, state, side, MEDIUM_WEIGHTS);
      const middle = apply.mock.calls.filter(([, , given]) => {
        const value = "value" in given ? given.value : null;
        return value?.kind === "placeInfluence" && isMiddlePlacement(state.public, side, options, value.country);
      });
      expect(middle).toHaveLength(1);
    },
    WHOLE_GAMES_MS,
  );
});

describe("isMiddlePlacement: what the rules still work out for itself", () => {
  const start = once((): PublicState => pastOpening(rules, newSixRegionMapGame(1)).public);
  /** Two countries LIO places in at a cost of 1, and one SAE is given control of, so LIO pays 2 there. */
  const board = once((): { pub: PublicState; open: string; other: string; held: string } => {
    const pub = start();
    const [open, other, held] = pub.map!.countries.map((c) => c.id).filter((id) => placementCost(pub, "lio", id) === 1);
    const influence = pub.influence!.map((e) => (e.country === held ? { ...e, lio: 0, sae: 9 } : e));
    return { pub: { ...pub, influence }, open: open!, other: other!, held: held! };
  });
  const middle = (points: number, countries: string[], country: string, more: Partial<PlaceOptions> = {}): boolean =>
    isMiddlePlacement(board().pub, "lio", { points, countries, ...more }, country);

  it("takes a placement with a point left over and another country still at 1", () => {
    const { open, other, held } = board();
    expect(placementCost(board().pub, "lio", held)).toBe(2);
    expect(middle(2, [open, other, held], open)).toBe(true);
    expect(middle(3, [open, other, held], held)).toBe(true);
    expect(middle(2, [open, other, held], held, { flatCost: true })).toBe(true);
  });

  it("leaves the last point to the rules: a turn's end, a draw or a card may follow it", () => {
    const { open, other } = board();
    expect(middle(1, [open, other], open)).toBe(false);
  });

  it("leaves a country the rival controls to the rules when its price takes what is left", () => {
    const { open, other, held } = board();
    expect(middle(2, [open, other, held], held)).toBe(false);
  });

  it("leaves it to the rules when no other country is still at 1, as after a one-per-country spend's last", () => {
    const { open, held } = board();
    expect(middle(2, [open], open, { oncePerCountry: true })).toBe(false);
    expect(middle(2, [open, held], open)).toBe(false);
  });

  it("leaves a country out of reach to the rules", () => {
    const { open, other } = board();
    expect(middle(2, [open, other], "nowhere")).toBe(false);
  });

  it("leaves an opening placement to the rules", () => {
    const { pub, open, other } = board();
    const opening = { ...pub, opening: {} } as unknown as PublicState;
    expect(isMiddlePlacement(opening, "lio", { points: 2, countries: [open, other] }, open)).toBe(false);
  });
});
