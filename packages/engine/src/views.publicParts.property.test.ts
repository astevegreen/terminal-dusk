// Property test, the public part: over the same random games as views.property.test.ts (generators in
// test/viewsGames.ts), every viewer sees the Contingency decks, the map, influence, Escalation and the score alike,
// and the omniscient view equals the state.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DECKS, SIDES, viewFor } from "./index.ts";
import { byCodeUnit } from "./test/sort.ts";
import { gameArb, leaks, play } from "./test/viewsGames.ts";

// Each property builds hundreds of random games; the slowest took 1.5 s beside the other packages, 30% of the 5-second default.
describe("views over random games", { timeout: 30_000 }, () => {
  it("each Contingency deck's full contents are the setup's sorted, its numbers left are its secret order sorted, and views show both but never the order", () => {
    const ascending = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          for (const side of DECKS) {
            const open = s.public.contingency[side];
            expect(open.cards).toEqual(ascending(game.setup.contingency[side]));
            expect(open.left).toEqual(ascending(s.secret.contingency[side]));
            expect(s.secret.contingency[side].length).toBeGreaterThanOrEqual(3);
            for (const viewer of [...SIDES, "spectator"] as const) {
              const seen = viewFor(s, viewer).public.contingency[side];
              expect(seen).toEqual(open);
              expect(Object.keys(seen).toSorted(byCodeUnit)).toEqual(["cards", "left"]);
            }
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("the omniscient view's sides equal the state's private compartments and its public equals the state's public compartment", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          const view = viewFor(s, "omniscient");
          expect(view.sides).toStrictEqual(s.private);
          expect(view.public).toStrictEqual(s.public);
          expect("secret" in view).toBe(false);
        }
      }),
      { numRuns: 300 },
    );
  });
  it("lio, sae and spectators see the state's map and influence alike; a game without a map has neither", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          expect("map" in s.public).toBe(game.setup.map !== undefined);
          expect("influence" in s.public).toBe(game.setup.map !== undefined);
          for (const viewer of [...SIDES, "spectator"] as const) {
            const seen = viewFor(s, viewer).public;
            expect(seen.map).toStrictEqual(s.public.map);
            expect(seen.influence).toStrictEqual(s.public.influence);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("Escalation is a whole number from 0 to 6 in a game with a map, absent without one, and every viewer sees it alike", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          expect("escalation" in s.public).toBe(game.setup.map !== undefined);
          if (game.setup.map !== undefined) {
            expect(Number.isInteger(s.public.escalation)).toBe(true);
            expect(s.public.escalation).toBeGreaterThanOrEqual(0);
            expect(s.public.escalation).toBeLessThanOrEqual(6);
          }
          for (const viewer of [...SIDES, "spectator"] as const) {
            expect(viewFor(s, viewer).public.escalation).toBe(s.public.escalation);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("the score track is a whole number within its ends exactly when the map has scoring, and every viewer sees it alike", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        const scoring = game.setup.map?.scoring;
        for (const s of play(game)) {
          expect("score" in s.public).toBe(scoring !== undefined);
          if (scoring !== undefined) {
            expect(Number.isInteger(s.public.score)).toBe(true);
            expect(Math.abs(s.public.score!)).toBeLessThanOrEqual(scoring.track.end);
            const atEnd = Math.abs(s.public.score!) === scoring.track.end;
            const status = s.public.status;
            expect(atEnd).toBe(status.kind === "over" && status.reason === "trackEnd");
          }
          for (const viewer of [...SIDES, "spectator"] as const) {
            expect(viewFor(s, viewer).public.score).toBe(s.public.score);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("the random games really include games with a map and with starting influence", () => {
    const games = fc.sample(gameArb, { numRuns: 200, seed: 1 });
    expect(games.filter((g) => g.setup.map !== undefined).length).toBeGreaterThan(50);
    expect(games.filter((g) => (g.setup.map?.startingInfluence.length ?? 0) > 0).length).toBeGreaterThan(30);
    expect(games.filter((g) => g.setup.map?.scoring !== undefined).length).toBeGreaterThan(25);
  });
  it("the leak check itself finds a hidden card when one is planted in a view", () => {
    const game = fc.sample(gameArb, { numRuns: 1, seed: 7 })[0]!;
    const s = play({ ...game, setup: { ...game.setup, deck: ["n1z"] } })[0]!;
    const planted = { ...s, public: { ...s.public, discard: ["n1z"] } };
    expect(leaks(planted, "spectator", game)).toContain('"n1z"');
  });
});
