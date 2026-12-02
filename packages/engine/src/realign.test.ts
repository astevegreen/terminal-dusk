// R16c (#317): the action menu and realigning (docs/design/map-and-points.md, "Points and actions" 2; owner, 26 Oct,
// "approved as recommended"). Each point buys one attempt, each attempt may pick a different country where the
// rival has influence, each side draws from its own deck, and the home box adds 1. Built on the test map
// (test/map.ts): alpha-bravo, bravo-charlie, alpha-charlie, charlie-delta, delta-echo; LIO's home box touches alpha,
// SAE's echo and delta. Every Contingency card in a deck has the same number, so the draws are known.
import { describe, expect, it } from "vitest";
import { apply, legalAnswers } from "./index.ts";
import type { GameState, Step } from "./index.ts";
import { accepted, applied, ruleset, startWith } from "./test/game.ts";
import { mapGame, spend } from "./test/mapGame.ts";
import { allClosed, answer, game, pick, realigning, realignIn, type Counts } from "./test/realignGame.ts";
import { menu, raceGame, raceRules } from "./test/techRace.ts";

describe("the action menu (R16c)", () => {
  it("offers place, intervene (R16b) and realign, in that order, when all are possible, with the points to spend", () => {
    const { state, events } = startWith([spend("lio", 2)], ruleset, game());
    expect(events).toEqual([{ kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 }]);
    expect(state.public.pending).toEqual([
      {
        id: expect.any(String),
        side: "lio",
        kind: "chooseAction",
        options: { points: 2, actions: ["place", "intervene", "realign"], targets: ["charlie", "echo"] },
      },
    ]);
    expect(legalAnswers(ruleset, state, "lio")).toEqual([
      { kind: "chooseAction", action: "place" },
      { kind: "chooseAction", action: "intervene", country: "charlie" },
      { kind: "chooseAction", action: "intervene", country: "echo" },
      { kind: "chooseAction", action: "realign" },
    ]);
    expect(legalAnswers(ruleset, state, "sae")).toEqual([]);
  });

  it("all the points go to the one action picked: picking place asks for placings with every point", () => {
    const start = startWith([spend("lio", 2)], ruleset, game()).state;
    const next = accepted(start, pick(start, "place"));
    expect(next.public.pending[0]).toMatchObject({ kind: "placeInfluence", options: { points: 2 } });
  });

  it("all the points go to the one action picked: picking realign gives one attempt per point", () => {
    const start = startWith([spend("lio", 3)], ruleset, game()).state;
    const next = accepted(start, pick(start, "realign"));
    expect(next.public.pending).toEqual([
      { id: expect.any(String), side: "lio", kind: "realign", options: { attempts: 3, targets: ["charlie", "echo"] } },
    ]);
  });

  it("is not offered when the rival has no influence anywhere: the points go straight to placing", () => {
    const { state } = startWith([spend("lio", 2)], ruleset, game(undefined, { alpha: { lio: 2 } }));
    expect(state.public.pending[0]).toMatchObject({ kind: "placeInfluence", options: { points: 2 } });
  });

  it("is not offered when the rival's influence is only in closed regions: with nothing to place, the points are lost", () => {
    // LIO has no influence: only alpha is in reach, and SAE controls it (2, stability 2), so 1 point buys nothing.
    // At Escalation 5 every region is closed to interventions and realignments ("Thresholds close regions").
    const { state, events } = startWith(
      [spend("lio", 1), { op: "marker", label: "after" }],
      ruleset,
      allClosed(game(undefined, { alpha: { sae: 2 } })),
    );
    expect(events.map((e) => e.kind)).toEqual(["pointsSpent", "marker"]);
    expect(state.public.stack).toEqual([]);
    expect(state.public.pending.some((d) => d.kind === "chooseAction" || d.kind === "placeInfluence")).toBe(false);
  });

  it("passing, offered beside a tech race attempt, leaves the points unspent, and the program runs on", () => {
    // As above, but the points come from a card played for them and LIO can afford the tech race's first move:
    // the race is possible and nothing else is, so the menu offers it or passing (never forced, #317 review).
    const raced = raceGame();
    const base = allClosed({
      ...raced,
      public: { ...raced.public, influence: mapGame({ alpha: { sae: 2 } }).public.influence! },
    });
    const playStep: Step = { op: "spendPoints", side: "lio", amount: 1, play: true };
    const start = startWith([playStep, { op: "marker", label: "after" }], raceRules, base).state;
    expect(menu(start)).toEqual(["techRace", "pass"]);
    const done = applied(start, pick(start, "pass"), raceRules);
    expect(done.events.map((e) => e.kind)).toEqual(["marker"]);
    expect(done.state.public.influence).toEqual(start.public.influence);
    expect(done.state.public.stack).toEqual([]);
    expect(done.state.public.pending.map((d) => d.kind)).toEqual(["playCardAs"]);
  });

  it("pass is not on the menu when placing is possible: declining realign there means placing", () => {
    const start = startWith([spend("lio", 2)], ruleset, game()).state;
    const r = apply(ruleset, start, pick(start, "pass"));
    expect(r.ok ? "accepted" : r.error.code).toBe("illegalAnswer");
  });

  it("pass is not on the menu when an intervention is possible: declining realign there means intervening", () => {
    // As in the realign-or-pass case, but with regions open: SAE's alpha can take an intervention.
    const start = startWith([spend("lio", 1)], ruleset, game(undefined, { alpha: { sae: 2 } })).state;
    expect(start.public.pending[0]).toMatchObject({ options: { actions: ["intervene", "realign"] } });
    const r = apply(ruleset, start, pick(start, "pass"));
    expect(r.ok ? "accepted" : r.error.code).toBe("illegalAnswer");
  });

  it("an action not on the menu is refused as illegal", () => {
    const start = startWith([spend("lio", 2)], ruleset, game()).state;
    const r = apply(ruleset, start, answer(start, { kind: "chooseAction", action: "surrender" as "place" }));
    expect(r.ok ? "accepted" : r.error.code).toBe("illegalAnswer");
  });
});

describe("closed regions (Thresholds close regions)", () => {
  // The test map closes south at Escalation 3, east at 4 and north at 5. SAE has influence in delta (south),
  // foxtrot (east) and alpha (north); LIO controls charlie, so it can always place.
  const SPREAD: Counts = { charlie: { lio: 3 }, delta: { sae: 1 }, foxtrot: { sae: 1 }, alpha: { sae: 1 } };
  const at = (escalation: number): GameState => {
    const g = game(undefined, SPREAD);
    return { ...g, public: { ...g.public, escalation } };
  };

  it("a country in a closed region is not a realign target; those in open regions still are", () => {
    expect(legalAnswers(ruleset, realigning([spend("lio", 1)], at(2)).state, "lio")).toEqual([
      { kind: "realign", country: "alpha" },
      { kind: "realign", country: "delta" },
      { kind: "realign", country: "foxtrot" },
      { kind: "realign", country: null },
    ]);
    expect(legalAnswers(ruleset, realigning([spend("lio", 1)], at(4)).state, "lio")).toEqual([
      { kind: "realign", country: "alpha" },
      { kind: "realign", country: null },
    ]);
  });

  it("with every region the rival is in closed, realign is not on the menu", () => {
    const { state } = startWith([spend("lio", 2)], ruleset, at(5));
    expect(state.public.pending[0]).toMatchObject({ kind: "placeInfluence", options: { points: 2 } });
  });

  it("an attempt aimed at a country whose region is closed is refused as illegal", () => {
    const { state } = realigning([spend("lio", 1)], at(3));
    const r = apply(ruleset, state, realignIn(state, "delta"));
    expect(r.ok ? "accepted" : r.error.code).toBe("illegalAnswer");
  });
});
