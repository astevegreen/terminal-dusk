// What a side can know before it intervenes (owner, 24 Dec 2026: show the draw it needs, and warn of a crisis): the
// preview must agree with what the intervention then does. Test map (test/map.ts): charlie is a battleground of
// stability 3, echo has stability 1 and SAE's 3 influence.
import { describe, expect, it } from "vitest";
import { copyState } from "./copy.ts";
import { interventionPreview } from "./index.ts";
import type { CountryId, GameState } from "./index.ts";
import { intervene } from "./intervening.ts";
import { mapGame, nextDraw } from "./test/mapGame.ts";

const at = (state: GameState, escalation: number): GameState => ({
  ...state,
  public: { ...state.public, escalation },
});
const FULL = [1, 2, 3, 4, 5, 6];

/** The result of LIO's intervention with `points` in `country` when it draws `draw`, and whether it was a crisis. */
function played(start: GameState, country: CountryId, points: number, draw: number) {
  const state = copyState(nextDraw(start, "lio", draw));
  const events: Parameters<typeof intervene>[4] = [];
  intervene(state, "lio", country, points, events);
  const done = events.find((e) => e.kind === "intervened")!;
  return {
    result: done.kind === "intervened" ? done.result : NaN,
    crisis: events.some((e) => e.kind === "escalationCrisis"),
  };
}

describe("interventionPreview", () => {
  it.each(["charlie", "echo"])("names the lowest draw that works in %s, for every number of points", (country) => {
    const start = mapGame();
    for (let points = 1; points <= 6; points++) {
      const works = FULL.filter((draw) => played(start, country, points, draw).result > 0);
      const { draw } = interventionPreview(start.public, "lio", country, points);
      expect(draw, `${points} points`).toBe(works[0] ?? null);
    }
  });

  describe("with few numbers left in the deck", () => {
    const start = mapGame();
    /** Charlie needs a 4 with 3 points. `used`: LIO has the redraw, and has used it so many times this turn. */
    const holding = (left: number[], used?: number) =>
      interventionPreview(
        {
          ...start.public,
          contingency: { ...start.public.contingency, lio: { cards: FULL, left } },
          ...(used === undefined
            ? {}
            : {
                abilities: {
                  lio: { id: "resilientInstitutions", perTurn: 1, used },
                  sae: { id: "unifiedCommand", bonus: 1, ready: false, used: 0 },
                },
              }),
        },
        "lio",
        "charlie",
        3,
      ).draw;
    it("says no draw works once every number high enough is out", () => {
      expect(holding([1, 2, 3, 4])).toBe(4);
      expect(holding([1, 2, 3, 3])).toBeNull();
      expect(holding([1, 2, 3])).toBeNull();
    });

    it("counts the whole deck when a 1 set aside would bring it back before the second draw", () => {
      expect(holding([1, 2, 3], 0)).toBe(4);
      expect(holding([2, 3, 3], 0)).toBeNull();
      expect(holding([1, 2, 3, 3], 0)).toBeNull();
    });

    it("counts no such second draw once the redraw is used this turn", () => {
      expect(holding([1, 2, 3], 1)).toBeNull();
    });
  });

  it("counts the tech race's +1 for the side that holds AI, and only for it", () => {
    const start = mapGame();
    const plain = interventionPreview(start.public, "lio", "charlie", 3).draw!;
    const holds = (marker: number) =>
      interventionPreview({ ...start.public, techRace: { ...start.public.techRace!, marker } }, "lio", "charlie", 3)
        .draw;
    expect(new Set([holds(-4), holds(4)])).toEqual(new Set([plain, plain - 1]));
  });

  it("warns of a crisis exactly when the intervention would cause one", () => {
    for (let escalation = 0; escalation <= 5; escalation++)
      for (const country of ["charlie", "echo"]) {
        const start = at(mapGame(), escalation);
        expect(interventionPreview(start.public, "lio", country, 2).crisis, `${country} at ${escalation}`).toBe(
          played(start, country, 2, 6).crisis,
        );
      }
  });
});
