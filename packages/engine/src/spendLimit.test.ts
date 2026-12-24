// Card points with a limit (#1106, plan step 3b): a spendPoints step may name the regions or countries its points
// can go to, and may only place influence, at most once per country, or at 1 point wherever it goes. Built on the
// test map (test/map.ts): north (alpha, bravo, charlie), south (delta, echo), east (foxtrot); LIO has 2 in alpha and
// 1 in charlie, SAE 3 in echo and 1 in charlie, so LIO reaches alpha, bravo, charlie and delta.
import { describe, expect, it } from "vitest";
import { apply, legalAnswers, placementCost, reconstruct, hiddenPart, viewFor } from "./index.ts";
import type { AnswerValue, CountryId, GameEvent, GameState, Side, Step } from "./index.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { applied, marker, markers, playAnswer, ruleset, sideCard, startWith, withCards } from "./test/game.ts";
import { choose, countOf, interveneIn, mapGame, spend } from "./test/mapGame.ts";
import { menu, placeAction } from "./test/techRace.ts";

type Played = { state: GameState; events: GameEvent[] };

/** Runs `steps`, then a marker "after" that tells whether the program ran on. */
const run = (step: Step, state: GameState = mapGame()): Played =>
  startWith([step, marker("after")], ruleset, deepFreeze(state));

const optionsOf = (state: GameState) => state.public.pending[0]?.options;
const openTo = (state: GameState, side: Side = "lio"): AnswerValue[] => legalAnswers(ruleset, state, side);
const placeable = (state: GameState, side: Side = "lio"): CountryId[] =>
  openTo(state, side).flatMap((a) => (a.kind === "placeInfluence" ? [a.country] : []));

/** Answers the open placing with `country`. */
function place(state: GameState, country: CountryId): Played {
  const d = state.public.pending[0]!;
  return applied(state, { decisionId: d.id, side: d.side, value: { kind: "placeInfluence", country } });
}
const costs = (events: readonly GameEvent[]): number[] =>
  events.flatMap((e) => (e.kind === "influencePlaced" ? [e.cost] : []));

describe("points limited to regions or countries", () => {
  it("places only in the named countries the side can reach, in the map's order", () => {
    const { state } = run(spend("lio", 2, { in: { countries: ["delta", "alpha", "echo"] }, placeOnly: true }));
    expect(state.public.pending).toEqual([
      expect.objectContaining({ kind: "placeInfluence", options: { points: 2, countries: ["alpha", "delta"] } }),
    ]);
    expect(placeable(state)).toEqual(["alpha", "delta"]);
  });

  it("places only in the countries of the named regions", () => {
    const south = run(spend("lio", 1, { in: { regions: ["south"] }, placeOnly: true })).state;
    expect(placeable(south)).toEqual(["delta"]);
    const both = run(spend("lio", 1, { in: { regions: ["south", "north"] }, placeOnly: true })).state;
    expect(placeable(both)).toEqual(["alpha", "bravo", "charlie", "delta"]);
  });

  it("narrows the action menu too: interventions, and placing picked on it", () => {
    const { state } = run(spend("lio", 2, { in: { countries: ["charlie", "bravo"] } }));
    expect(menu(state)).toEqual(["place", "intervene", "realign"]);
    // SAE has influence in charlie and echo; echo is outside the limit.
    expect(openTo(state)).toContainEqual(interveneIn("charlie"));
    expect(openTo(state)).not.toContainEqual(interveneIn("echo"));
    expect(placeable(applied(state, choose(state, placeAction)).state)).toEqual(["bravo", "charlie"]);
  });

  it("narrows every realignment of the step, the second attempt as well as the first", () => {
    const start = mapGame({ alpha: { lio: 2 }, charlie: { sae: 20 }, echo: { sae: 3 } });
    const { state } = run(spend("lio", 2, { in: { regions: ["north"] } }), start);
    const first = applied(state, choose(state, { kind: "chooseAction", action: "realign" })).state;
    const onlyCharlie = [
      { kind: "realign", country: "charlie" },
      { kind: "realign", country: null },
    ];
    expect(openTo(first)).toEqual(onlyCharlie);
    const d = first.public.pending[0]!;
    const refused = apply(ruleset, first, {
      decisionId: d.id,
      side: "lio",
      value: { kind: "realign", country: "echo" },
    });
    expect(refused.ok ? "accepted" : refused.error.code).toBe("illegalAnswer");
    const second = applied(first, {
      decisionId: d.id,
      side: "lio",
      value: { kind: "realign", country: "charlie" },
    }).state;
    expect(openTo(second)).toEqual(onlyCharlie);
  });

  it("offers no action whose countries are all outside the limit", () => {
    // Bravo has no SAE influence, so nothing can be intervened in or realigned there: placing starts at once.
    const { state } = run(spend("lio", 1, { in: { countries: ["bravo"] } }));
    expect(state.public.pending[0]!.kind).toBe("placeInfluence");
    expect(placeable(state)).toEqual(["bravo"]);
  });

  it("a region Escalation has closed takes no intervention or realignment inside the limit either", () => {
    // Escalation 3 closes south, where SAE's echo is; delta, there too, can still be placed in.
    const start = mapGame();
    const closed: GameState = { ...start, public: { ...start.public, escalation: 3 } };
    const { state } = run(spend("lio", 1, { in: { regions: ["south"] } }), closed);
    expect(state.public.pending[0]!.kind).toBe("placeInfluence");
    expect(placeable(state)).toEqual(["delta"]);
  });
});

describe("points nothing can be done with never leave a player stuck", () => {
  const ranOn = (played: Played): void => {
    expect(markers(played.events)).toEqual(["after"]);
    expect(played.state.public.stack).toEqual([]);
    expect(played.state.public.pending.some((d) => ["placeInfluence", "chooseAction"].includes(d.kind))).toBe(false);
  };

  it.each<[string, Step]>([
    ["no named country is in reach", spend("lio", 2, { in: { countries: ["foxtrot"] } })],
    ["no named country is in reach, placing only", spend("lio", 2, { in: { countries: ["echo"] }, placeOnly: true })],
    ["the map lacks the named country", spend("lio", 2, { in: { countries: ["nowhere"] } })],
    ["the map lacks the named region", spend("lio", 2, { in: { regions: ["nowhere"] }, placeOnly: true })],
    ["a modifier or the card gives 0 points", spend("lio", 0, { in: { regions: ["north"] }, placeOnly: true })],
  ])("%s: the points are lost and the card runs on", (_, step) => {
    ranOn(run(step));
  });

  it("the game has no map: the points are lost and the card runs on", () => {
    const played = startWith([spend("lio", 2, { in: { countries: ["alpha"] }, placeOnly: true }), marker("after")]);
    ranOn(played);
  });

  it("ignores a named country the map lacks beside one it has", () => {
    const { state } = run(spend("lio", 1, { in: { countries: ["nowhere", "alpha"] }, placeOnly: true }));
    expect(placeable(state)).toEqual(["alpha"]);
  });
});

describe("points that only place influence", () => {
  it("skips the action menu though an intervention and a realignment are possible", () => {
    const { state } = run(spend("lio", 2, { placeOnly: true }));
    expect(state.public.pending[0]).toMatchObject({
      kind: "placeInfluence",
      options: { points: 2, countries: ["alpha", "bravo", "charlie", "delta"] },
    });
  });

  it("without the other options, the choice carries no key for them", () => {
    const { state } = run(spend("lio", 2, { placeOnly: true }));
    expect(Object.keys(optionsOf(state)!)).toEqual(["points", "countries"]);
  });

  it("once per country: each country used is closed, and points no open country can take are lost", () => {
    const { state } = run(
      spend("lio", 3, { in: { countries: ["alpha", "bravo"] }, placeOnly: true, oncePerCountry: true }),
    );
    expect(optionsOf(state)).toEqual({ points: 3, countries: ["alpha", "bravo"], oncePerCountry: true });
    const one = place(state, "alpha").state;
    expect(placeable(one)).toEqual(["bravo"]);
    const again = apply(ruleset, one, {
      decisionId: one.public.pending[0]!.id,
      side: "lio",
      value: { kind: "placeInfluence", country: "alpha" },
    });
    expect(again.ok ? "accepted" : again.error.code).toBe("illegalAnswer");
    const done = place(one, "bravo");
    expect(markers(done.events)).toEqual(["after"]);
    expect([countOf(done.state, "alpha", "lio"), countOf(done.state, "bravo", "lio")]).toEqual([3, 1]);
  });

  it("flat cost: an influence costs 1 where the rival controls the country, at every placement", () => {
    const start = mapGame({ alpha: { sae: 4 } });
    const { state } = run(spend("lio", 2, { placeOnly: true, flatCost: true }), start);
    expect(optionsOf(state)).toEqual({ points: 2, countries: ["alpha"], flatCost: true });
    const one = place(state, "alpha");
    expect(costs(one.events)).toEqual([1]);
    const two = place(one.state, "alpha");
    expect(costs(two.events)).toEqual([1]);
    expect(countOf(two.state, "alpha", "lio")).toBe(2);
    expect(markers(two.events)).toEqual(["after"]);
  });

  it("without a flat cost the same country costs 2, so 1 point there is lost", () => {
    const start = mapGame({ alpha: { sae: 4 } });
    expect(markers(run(spend("lio", 1, { placeOnly: true }), start).events)).toEqual(["after"]);
    expect(placeable(run(spend("lio", 1, { placeOnly: true, flatCost: true }), start).state)).toEqual(["alpha"]);
  });

  it("placementCost says 1 under a flat cost, and still null out of reach", () => {
    const pub = mapGame({ alpha: { sae: 4 } }).public;
    expect(placementCost(pub, "lio", "alpha")).toBe(2);
    expect(placementCost(pub, "lio", "alpha", true)).toBe(1);
    expect(placementCost(pub, "lio", "foxtrot", true)).toBeNull();
  });

  it("an event worth 1 less or more changes the points as for any card's spend", () => {
    const worth = (add: number): Step => ({
      op: "modifier",
      mod: { hook: "opsValue", side: "lio", add },
      duration: { kind: "turnEnd" },
    });
    const limited = spend("lio", 2, { in: { countries: ["alpha"] }, placeOnly: true });
    // A modifier needs the card it comes from, so LIO plays l2 for its event.
    const optionsAfter = (add: number) => {
      const rs = withCards(sideCard("l2", 1, [worth(add), limited]));
      const start = mapGame();
      return applied(start, playAnswer(start, "lio", "l2", "event"), rs).state.public.pending;
    };
    expect(optionsAfter(1)).toEqual([expect.objectContaining({ options: { points: 3, countries: ["alpha"] } })]);
    expect(optionsAfter(-1)).toEqual([expect.objectContaining({ options: { points: 1, countries: ["alpha"] } })]);
    expect(optionsAfter(-2).map((d) => d.kind)).toEqual(["playCardAs"]);
  });

  it("the state rebuilds from what each side is shown, limits included, in the middle of the placing", () => {
    const { state } = run(spend("lio", 3, { placeOnly: true, oncePerCountry: true, flatCost: true }));
    const mid = place(state, "alpha").state;
    for (const side of ["lio", "sae"] as const) {
      expect(reconstruct(viewFor(mid, side), hiddenPart(mid, side))).toEqual(mid);
      expect(viewFor(mid, side).public.pending).toEqual(mid.public.pending);
    }
  });
});

describe("a turn-end payment inside a limit", () => {
  it("only places, in the named countries, under the step's own rules", () => {
    const reaction = spend("lio", 2, { in: { countries: ["alpha"] }, placeOnly: true, flatCost: true });
    const paying: Step = { op: "trigger", hook: "turnEnd", do: [reaction], duration: { kind: "turnEnd" } };
    const rs = withCards(sideCard("l2", 1, [paying]), sideCard("s2", 1));
    const start = mapGame({ alpha: { sae: 4 }, bravo: { lio: 1 } });
    const lio = applied(start, playAnswer(start, "lio", "l2", "event"), rs).state;
    const ended = applied(lio, playAnswer(lio, "sae", "s2", "event"), rs).state;
    expect(ended.public.pending).toEqual([
      expect.objectContaining({
        kind: "placeInfluence",
        side: "lio",
        options: { points: 2, countries: ["alpha"], flatCost: true },
      }),
    ]);
  });

  it("a limit without placeOnly holds there too", () => {
    const reaction = spend("lio", 1, { in: { countries: ["charlie"] } });
    const paying: Step = { op: "trigger", hook: "turnEnd", do: [reaction], duration: { kind: "turnEnd" } };
    const rs = withCards(sideCard("l2", 1, [paying]), sideCard("s2", 1));
    const start = mapGame();
    const lio = applied(start, playAnswer(start, "lio", "l2", "event"), rs).state;
    const ended = applied(lio, playAnswer(lio, "sae", "s2", "event"), rs).state;
    expect(ended.public.pending).toEqual([
      expect.objectContaining({ kind: "placeInfluence", options: { points: 1, countries: ["charlie"] } }),
    ]);
  });
});
