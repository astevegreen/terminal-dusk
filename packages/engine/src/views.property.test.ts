// Property test: over random games with random hands and draw piles, and random programs
// on the resolution stack (some with simultaneous pairs), views rebuild the state exactly and never
// leak hidden data, including a side's unrevealed pick. (Generators: test/viewsGames.ts; the public parts, such as
// the decks, map and score, are in views.publicParts.property.test.ts.)
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hiddenPart, reconstruct, SIDES, viewFor } from "./index.ts";
import type { PlayerView, Viewer } from "./index.ts";
import { gameArb, halfAnswered, leaks, play } from "./test/viewsGames.ts";

// Each property builds hundreds of random games; the slowest took 2 s beside the other packages, 40% of the 5-second default.
describe("views over random games", { timeout: 30_000 }, () => {
  it("reconstruct(viewFor(s, x), hiddenPart(s, x)) deep-equals s after every step, for both sides", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          for (const side of SIDES) {
            expect(reconstruct(viewFor(s, side), hiddenPart(s, side))).toStrictEqual(s);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("the random games really pause programs on the stack, and really leave pairs half answered", () => {
    const states = fc.sample(gameArb, { numRuns: 200, seed: 1 }).flatMap(play);
    expect(states.filter((s) => s.public.stack.length > 1).length).toBeGreaterThan(20);
    expect(states.filter(halfAnswered).length).toBeGreaterThan(20);
    expect(states.filter((s) => s.public.stack.length > 0 && halfAnswered(s)).length).toBeGreaterThan(5);
  });
  it("when a side makes its pick, the other side's and the spectator's views change only in meta.seq and public.pending", () => {
    const setAside = (v: PlayerView) => ({ ...v, meta: { ...v.meta, seq: 0 }, public: { ...v.public, pending: [] } });
    fc.assert(
      fc.property(gameArb, (game) => {
        const states = play(game);
        for (let i = 1; i < states.length; i++) {
          const [before, after] = [states[i - 1]!, states[i]!];
          const picker = SIDES.find((side) => after.private[side].picks.length > before.private[side].picks.length);
          if (!picker) continue;
          for (const viewer of [...SIDES.filter((x) => x !== picker), "spectator"] as Viewer[]) {
            expect(setAside(viewFor(after, viewer))).toEqual(setAside(viewFor(before, viewer)));
          }
        }
      }),
      { numRuns: 300 },
    );
  });
  it("no view for lio, sae or spectator contains generator state, the seed, a draw-pile card or an unseen hand card", () => {
    fc.assert(
      fc.property(gameArb, (game) => {
        for (const s of play(game)) {
          for (const viewer of [...SIDES, "spectator"] as const) expect(leaks(s, viewer, game)).toEqual([]);
        }
      }),
      { numRuns: 300 },
    );
  });
});
