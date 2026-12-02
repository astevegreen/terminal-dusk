// R16c (#317), the attempts: realigning itself, the bonus a realignment gets, and a card played for its points
// (docs/design/map-and-points.md, "Points and actions" 2). The action menu and the closed regions are in
// realign.test.ts; the shared setup is test/realignGame.ts (the test map of test/map.ts).
import { describe, expect, it } from "vitest";
import { apply, legalAnswers } from "./index.ts";
import { realignBonus } from "./realign.ts";
import { startProgram } from "./stack.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { accepted, applied, playAnswer, ruleset, sideCard, withCards } from "./test/game.ts";
import { countOf, spend } from "./test/mapGame.ts";
import {
  DELTA,
  drawnDecks,
  game,
  pick,
  realignedEvents,
  realigning,
  realignIn,
  type Counts,
} from "./test/realignGame.ts";

describe("realigning (R16c)", () => {
  it("may target any country where the rival has influence, adjacent or not, in the map's order, or stop", () => {
    // LIO has influence only in alpha; SAE in echo (not next to anything of LIO's) and foxtrot (no neighbours).
    const counts: Counts = { alpha: { lio: 2 }, echo: { sae: 1 }, foxtrot: { sae: 1 } };
    const { state } = realigning([spend("lio", 1)], game(undefined, counts));
    expect(legalAnswers(ruleset, state, "lio")).toEqual([
      { kind: "realign", country: "echo" },
      { kind: "realign", country: "foxtrot" },
      { kind: "realign", country: null },
    ]);
  });

  it("the side may stop early: the attempts left are not made, and the play ends", () => {
    const { state } = realigning([spend("lio", 3), { op: "marker", label: "after" }], game({ lio: 6, sae: 1 }));
    const second = applied(state, realignIn(state, "echo"));
    expect(second.state.public.pending[0]).toMatchObject({ kind: "realign", options: { attempts: 2 } });
    const done = applied(second.state, realignIn(second.state, null));
    expect(done.events.map((e) => e.kind)).toEqual(["marker"]);
    expect(done.state.public.influence).toEqual(second.state.public.influence);
    expect(done.state.public.stack).toEqual([]);
    expect(done.state.public.pending.some((d) => d.kind === "realign")).toBe(false);
  });

  it("the side may stop before its first attempt: nothing is drawn or removed", () => {
    const { state } = realigning([spend("lio", 2)], game());
    const done = applied(state, realignIn(state, null));
    expect(drawnDecks(done.events)).toEqual([]);
    expect(done.state.public.influence).toEqual(state.public.influence);
    expect(done.state.public.stack).toEqual([]);
  });

  it("a country where the rival has no influence is refused as illegal", () => {
    const { state } = realigning([spend("lio", 1)], game());
    for (const country of ["alpha", "bravo", "nowhere"]) {
      const r = apply(ruleset, state, realignIn(state, country));
      expect(r.ok ? "accepted" : r.error.code).toBe("illegalAnswer");
    }
  });

  it("each side draws one card from its own deck, the acting side first", () => {
    const { state } = realigning([spend("sae", 1)], game());
    const done = applied(state, realignIn(state, "charlie"));
    expect(drawnDecks(done.events)).toEqual(["sae", "lio"]);
  });

  it("each side draws from its own deck even in a rival's card's event: never the World deck", () => {
    // SAE runs LIO's card: worldFor "lio" sends the event's draws from LIO's deck to the World deck.
    const r = startProgram(ruleset, game(), [spend("sae", 1)], "l1", "sae", "lio");
    if (!r.ok) throw new Error(r.error.code);
    const menu = r.value.state;
    const atRealign = accepted(menu, pick(menu, "realign"));
    const done = applied(atRealign, realignIn(atRealign, "charlie"));
    expect(drawnDecks(done.events)).toEqual(["sae", "lio"]);
  });

  it("totals are draw + 1 per adjacent country controlled + 1 for more influence + 1 for a home box touching it", () => {
    const { state } = realigning([spend("lio", 1)], game({ lio: 5, sae: 1 }, DELTA));
    const done = applied(state, realignIn(state, "delta"));
    expect(realignedEvents(done.events)).toEqual([
      {
        kind: "realigned",
        visibility: "public",
        side: "lio",
        country: "delta",
        totals: { lio: 6, sae: 4 },
        loser: "sae",
        removed: 2,
      },
    ]);
    expect(countOf(done.state, "delta", "sae")).toBe(0);
    expect(countOf(done.state, "delta", "lio")).toBe(1);
  });

  it("the higher total removes the difference from the loser, stopping at 0", () => {
    // 6 + 1 against 1 + 3: a difference of 3, but SAE has only 2 there.
    const { state } = realigning([spend("lio", 1)], game({ lio: 6, sae: 1 }, DELTA));
    const done = applied(state, realignIn(state, "delta"));
    expect(realignedEvents(done.events)[0]).toMatchObject({ totals: { lio: 7, sae: 4 }, loser: "sae", removed: 2 });
    expect(countOf(done.state, "delta", "sae")).toBe(0);
  });

  it("the acting side can lose: then it loses the difference from its own influence", () => {
    // 1 + 1 against 3 + 3: LIO loses 4, and has only 1 there.
    const { state } = realigning([spend("lio", 1)], game({ lio: 1, sae: 3 }, DELTA));
    const done = applied(state, realignIn(state, "delta"));
    expect(realignedEvents(done.events)[0]).toMatchObject({ totals: { lio: 2, sae: 6 }, loser: "lio", removed: 1 });
    expect(countOf(done.state, "delta", "lio")).toBe(0);
    expect(countOf(done.state, "delta", "sae")).toBe(2);
  });

  it("a tie changes nothing", () => {
    const { state } = realigning([spend("lio", 1)], game({ lio: 3, sae: 1 }, DELTA));
    const done = applied(state, realignIn(state, "delta"));
    expect(realignedEvents(done.events)[0]).toMatchObject({ totals: { lio: 4, sae: 4 }, loser: null, removed: 0 });
    expect(countOf(done.state, "delta", "lio")).toBe(1);
    expect(countOf(done.state, "delta", "sae")).toBe(2);
  });

  it("each point buys one attempt, each may pick a different country, and the play ends after the last", () => {
    const { state } = realigning([spend("lio", 2), { op: "marker", label: "after" }], game({ lio: 6, sae: 1 }));
    const second = applied(state, realignIn(state, "echo"));
    expect(second.state.public.pending[0]).toMatchObject({ kind: "realign", options: { attempts: 1 } });
    const done = applied(second.state, realignIn(second.state, "charlie"));
    expect(realignedEvents([...second.events, ...done.events]).map((e) => e.country)).toEqual(["echo", "charlie"]);
    expect(done.events.map((e) => e.kind)).toContain("marker");
    expect(done.state.public.stack).toEqual([]);
    expect(done.state.public.pending.some((d) => d.kind === "realign")).toBe(false);
  });

  it("attempts left once the rival has no influence anywhere are lost, and the play ends", () => {
    const { state } = realigning([spend("lio", 3)], game({ lio: 6, sae: 1 }, { alpha: { lio: 2 }, echo: { sae: 1 } }));
    const done = applied(state, realignIn(state, "echo"));
    expect(countOf(done.state, "echo", "sae")).toBe(0);
    expect(done.state.public.stack).toEqual([]);
    expect(done.state.public.pending.some((d) => d.kind === "realign")).toBe(false);
  });

  it("never changes the state it is given (frozen input)", () => {
    const start = deepFreeze(realigning([spend("lio", 1)], game({ lio: 6, sae: 1 }, DELTA)).state);
    const next = accepted(start, realignIn(start, "delta"));
    expect(countOf(start, "delta", "sae")).toBe(2);
    expect(countOf(next, "delta", "sae")).toBe(0);
  });
});

describe("a realignment's bonus (R16c)", () => {
  const at = (counts: Counts) => game(undefined, counts).public;

  it("adds 1 for each adjacent country the side controls", () => {
    // Bravo's neighbours: alpha and charlie, both LIO's.
    expect(
      realignBonus(at({ alpha: { lio: 2 }, charlie: { lio: 3 }, bravo: { sae: 1, lio: 1 } }), "lio", "bravo"),
    ).toBe(2);
  });

  it("adds 1 for more influence in the target, and nothing for equal influence", () => {
    expect(realignBonus(at({ foxtrot: { lio: 2, sae: 1 } }), "lio", "foxtrot")).toBe(1);
    expect(realignBonus(at({ foxtrot: { lio: 1, sae: 1 } }), "lio", "foxtrot")).toBe(0);
  });

  it("adds 1 when the side's home box touches the target", () => {
    // Alpha touches LIO's home box only; echo SAE's only. Neither side has more influence or adjacent control.
    expect(realignBonus(at({ alpha: { lio: 1, sae: 1 } }), "lio", "alpha")).toBe(1);
    expect(realignBonus(at({ alpha: { lio: 1, sae: 1 } }), "sae", "alpha")).toBe(0);
    expect(realignBonus(at({ echo: { lio: 1, sae: 1 } }), "sae", "echo")).toBe(1);
    expect(realignBonus(at({ echo: { lio: 1, sae: 1 } }), "lio", "echo")).toBe(0);
  });
});

describe("a card played for its points can realign (R16c)", () => {
  it("asks for the action, realigns with each point, then the game moves on to the next play", () => {
    const rs = withCards(sideCard("l3", 2));
    const atPlay = game({ lio: 6, sae: 1 }, undefined, rs);
    const menu = accepted(atPlay, playAnswer(atPlay, "lio", "l3", "points"), rs);
    expect(menu.public.pending[0]).toMatchObject({ side: "lio", kind: "chooseAction", options: { points: 2 } });
    const first = accepted(menu, pick(menu, "realign"), rs);
    const second = accepted(first, realignIn(first, "echo"), rs);
    const done = accepted(second, realignIn(second, "charlie"), rs);
    expect(countOf(done, "echo", "sae")).toBe(0);
    expect(countOf(done, "charlie", "sae")).toBe(0);
    expect(done.public.pending).toEqual([expect.objectContaining({ side: "sae", kind: "playCardAs" })]);
    expect(done.public.discard).toContain("l3");
  });
});
