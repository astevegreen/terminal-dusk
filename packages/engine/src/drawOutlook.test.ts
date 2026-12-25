// #1201: in a card's event, Resilient institutions does not redraw a 1 when a 1 is at least as good for the side as
// any other number the draw could show (docs/design/sides.md, owner's plan decision 8: "I approve all
// recommendations"), as with the crisis draw: no abilityRedraw, and the turn's use is left. The programs below copy
// the shapes of the cards named in the decision; the real cards are played in their own card tests.
import { describe, expect, it } from "vitest";
import { copyJson } from "./copy.ts";
import { oneIsBest } from "./drawOutlook.ts";
import type { GameState, Setup, Side, Step, VarValue } from "./index.ts";
import { startProgram } from "./stack.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { marker, ruleset } from "./test/game.ts";
import { mapSetup } from "./test/map.ts";
import { drawn, drawsNext, game, redraws } from "./test/redraw.ts";

const spend = (side: Side, amount: number): Step => ({ op: "spendPoints", side, amount });
const lessOps = (side: Side): Step => ({
  op: "modifier",
  mod: { hook: "opsValue", side, add: -1, min: 1 },
  duration: { kind: "turnEnd" },
});
const atTurnEnd = (steps: Step[]): Step => ({
  op: "trigger",
  hook: "turnEnd",
  do: steps,
  duration: { kind: "turnEnd" },
});
const atLeast = (name: string, value: number, then: Step[], otherwise?: Step[]): Step => ({
  op: "if",
  cond: { op: "atLeast", var: name, value },
  then,
  ...(otherwise === undefined ? {} : { else: otherwise }),
});
const saysYes = (side: Side, then: Step[], otherwise?: Step[]): Step => ({
  op: "if",
  cond: { op: "yes", var: "v", side },
  then,
  ...(otherwise === undefined ? {} : { else: otherwise }),
});

/** A made-up card after its draw: 3 or more, LIO's spends are worth 1 less; then SAE's own choice. */
const PENALTY: Step[] = [
  atLeast("d", 3, [lessOps("lio")]),
  { op: "choose", who: "sae", decision: { kind: "yesNo" }, bind: "w" },
  {
    op: "if",
    cond: { op: "yes", var: "w" },
    then: [spend("sae", 1), lessOps("sae")],
    else: [atTurnEnd([spend("sae", 1)])],
  },
];
/** SARS (e2-neu-003) after its draw when only LIO hid the outbreak: 4 or more, SAE spends 2 at once. */
const SARS_HIDES: Step[] = [atLeast("dLio", 4, [spend("sae", 2)])];
/** Kyoto Protocol (e1-neu-008) after its shared draw. */
const KYOTO: Step[] = [
  saysYes("lio", [atLeast("d", 3, [spend("lio", 1)]), lessOps("lio")]),
  saysYes("sae", [atLeast("d", 3, [spend("sae", 1)]), lessOps("sae")]),
];
/** Asian Financial Crisis (e1-neu-002) after its shared draw. */
const CRISIS: Step[] = [
  saysYes("lio", [spend("lio", 2), lessOps("lio")], [atLeast("d", 3, [atTurnEnd([spend("sae", 1)])])]),
  saysYes("sae", [spend("sae", 2), lessOps("sae")], [atLeast("d", 3, [atTurnEnd([spend("lio", 1)])])]),
];
const add = (side: Side, country: string, amount: number): Step => ({ op: "addInfluence", side, country, amount });
const remove = (side: Side, country: string, amount: number): Step => ({
  op: "removeInfluence",
  side,
  country,
  amount,
});
const score = (towards: Side, by: 1 | 2): Step => ({ op: "moveScore", towards, by });
/** Mexican Drug War (e2-neu-010) after its draw, in `country`: 4 or more, LIO adds 1; otherwise each side loses 2. */
const drugWar = (country: string): Step[] => [
  atLeast("d", 4, [add("lio", country, 1)], [remove("lio", country, 2), remove("sae", country, 2)]),
];
/** Invasion of Iraq (e2-sae-001) after LIO's draw: 4 or more, LIO spends 1; otherwise the score moves 2 to SAE. */
const IRAQ: Step[] = [atLeast("d", 4, [spend("lio", 1)], [score("sae", 2)])];
/** South Africa Votes (e1-neu-010) after its shared draw: a yes brings 3 influence on 3 or more, a no 1 point. */
const VOTES: Step[] = [
  saysYes("lio", [atLeast("d", 3, [add("lio", "delta", 3)])], [spend("lio", 1)]),
  saysYes("sae", [atLeast("d", 3, [add("sae", "delta", 3)])], [spend("sae", 1)]),
];
/** An LIO card's own draw: 3 or more, LIO spends 1; otherwise SAE does. */
const OWN: Step[] = [atLeast("d", 3, [spend("lio", 1)], [spend("sae", 1)])];

/** Fall of the Taliban (e2-lio-014) after its draw: a lasting tag adds 1; 4 or more, LIO adds 2, otherwise SAE does. */
const TALIBAN: Step[] = [
  { op: "if", cond: { op: "has", marker: "tag" }, then: [{ op: "addToNumber", var: "d", amount: 1 }] },
  atLeast("d", 4, [add("lio", "alpha", 2)], [add("sae", "alpha", 2)]),
];

/** Stuxnet (e3-lio-001) after LIO's draw: a lasting tag adds 1; 3 or more brings LIO influence and a point, otherwise SAE's. */
const STUXNET: Step[] = [
  { op: "if", cond: { op: "has", marker: "tag" }, then: [{ op: "addToNumber", var: "d", amount: 1 }] },
  atLeast("d", 3, [add("lio", "alpha", 3), spend("lio", 1)], [spend("sae", 1)]),
];
/** Neptune Spear (e3-lio-002) after LIO's draw: 4 or more moves the score to LIO with a point, otherwise SAE adds. */
const NEPTUNE: Step[] = [atLeast("d", 4, [score("lio", 1), spend("lio", 1)], [add("sae", "alpha", 2)])];

const answers =
  (lio: boolean, sae: boolean) =>
  (name: string): VarValue | undefined =>
    name === "v" ? { lio, sae } : undefined;
const none: (name: string) => VarValue | undefined = () => undefined;
const best = (rest: Step[], bind = "d", side: Side = "lio", lookup = none, state: GameState = game()) =>
  oneIsBest(state, side, "lio", bind, rest, lookup);

describe("oneIsBest: whether a 1 is at least as good for the side as any other number", () => {
  it("a penalty on 3 or more: a 1 is LIO's best result (no penalty), whatever SAE chooses after", () => {
    expect(best(PENALTY)).toBe(true);
  });

  it("SARS when LIO hides: a 1 is LIO's best result (no points for SAE)", () => {
    expect(best(SARS_HIDES, "dLio")).toBe(true);
  });

  it("Kyoto Protocol: a 1 is LIO's best when only SAE's commitment hangs on the draw, or nothing does", () => {
    expect(best(KYOTO, "d", "lio", answers(false, true))).toBe(true);
    expect(best(KYOTO, "d", "lio", answers(false, false))).toBe(true);
  });

  it("Kyoto Protocol: not when LIO's own point hangs on the draw, alone or with SAE's", () => {
    expect(best(KYOTO, "d", "lio", answers(true, false))).toBe(false);
    expect(best(KYOTO, "d", "lio", answers(true, true))).toBe(false);
  });

  it("Asian Financial Crisis: a 1 is LIO's best when only SAE's turn-end point hangs on the draw, or nothing does", () => {
    expect(best(CRISIS, "d", "lio", answers(false, true))).toBe(true);
    expect(best(CRISIS, "d", "lio", answers(true, true))).toBe(true);
  });

  it("Asian Financial Crisis: not when LIO's turn-end point hangs on the draw, alone or with SAE's", () => {
    expect(best(CRISIS, "d", "lio", answers(true, false))).toBe(false);
    expect(best(CRISIS, "d", "lio", answers(false, false))).toBe(false);
  });

  it("an ordinary draw where a higher number helps LIO: a 1 is not its best", () => {
    expect(best(OWN)).toBe(false);
    expect(best([atLeast("d", 3, [spend("lio", 3)], [spend("lio", 1)])])).toBe(false);
    expect(best([atLeast("d", 3, [spend("lio", 1), spend("sae", 1)], [spend("sae", 1)])])).toBe(false);
  });

  it("Fall of the Taliban: a 1 is not LIO's best, with the tag lasting or not", () => {
    expect(best(TALIBAN)).toBe(false);
    const tagged = copyJson(game());
    tagged.public.markers = ["tag"];
    expect(best(TALIBAN, "d", "lio", none, tagged)).toBe(false);
  });

  it("Stuxnet and Neptune Spear: a 1 is never LIO's best number, with programme revealed lasting or not", () => {
    expect(best(STUXNET)).toBe(false);
    const tagged = copyJson(game());
    tagged.public.markers = ["tag"];
    expect(best(STUXNET, "d", "lio", none, tagged)).toBe(false);
    expect(best(NEPTUNE)).toBe(false);
  });

  it("it asks for the side whose redraw it is: for SAE, LIO's penalty on 3 or more makes a 1 not SAE's best", () => {
    expect(best(PENALTY, "d", "sae")).toBe(false);
  });

  it("a fixed change of influence is good for its side when added and bad for it when removed", () => {
    const change = (op: "addInfluence" | "removeInfluence", side: Side): Step[] => [
      atLeast("d", 3, [{ op, side, country: "alpha", amount: 1 }]),
    ];
    // What only a 3 or more brings must not help LIO, or its 1 is no longer its best result.
    expect(best(change("addInfluence", "sae"))).toBe(true);
    expect(best(change("removeInfluence", "lio"))).toBe(true);
    expect(best(change("addInfluence", "lio"))).toBe(false);
    expect(best(change("removeInfluence", "sae"))).toBe(false);
  });

  it("a move of the score is good for the side it goes towards", () => {
    const move = (towards: Side): Step[] => [atLeast("d", 3, [{ op: "moveScore", towards, by: 1 }])];
    expect(best(move("sae"))).toBe(true);
    expect(best(move("lio"))).toBe(false);
  });

  // The rule as written (sides.md): a 1 stands only when nothing a higher number brings helps LIO and nothing a 1 brings
  // hurts it, and LIO still redraws when the higher number helps SAE too. So here, where a 4 always adds LIO influence,
  // who stands in the country changes nothing (architect's decision, #1106).
  it("Mexican Drug War: a 4 adds LIO influence, so a 1 is never its best, whoever holds the country", () => {
    // Only SAE stands in echo and only LIO in alpha; both have 1 in charlie, and neither has any in delta.
    for (const country of ["echo", "alpha", "charlie", "delta"]) expect(best(drugWar(country)), country).toBe(false);
  });

  it("a country the map lacks is weighed like any other", () => {
    expect(best(drugWar("atlantis"))).toBe(false);
    expect(best([atLeast("d", 3, [add("sae", "atlantis", 1)])])).toBe(true);
  });

  it("Invasion of Iraq: a 1 moves the score to SAE and a 4 gives LIO a point, so a 1 is not LIO's best", () => {
    expect(best(IRAQ)).toBe(false);
    // Each half alone is enough.
    expect(best([atLeast("d", 4, [], [score("sae", 2)])])).toBe(false);
    expect(best([atLeast("d", 4, [spend("lio", 1)])])).toBe(false);
  });

  it("South Africa Votes: a 1 is LIO's best when only SAE courts, or nobody does", () => {
    expect(best(VOTES, "d", "lio", answers(false, true))).toBe(true);
    expect(best(VOTES, "d", "lio", answers(false, false))).toBe(true);
  });

  it("South Africa Votes: not when LIO courts, alone or with SAE", () => {
    expect(best(VOTES, "d", "lio", answers(true, false))).toBe(false);
    expect(best(VOTES, "d", "lio", answers(true, true))).toBe(false);
  });

  it("influence in two countries, or with a score move, is weighed step by step: one gain for LIO is enough", () => {
    expect(best([atLeast("d", 3, [add("sae", "alpha", 1), remove("lio", "charlie", 1)])])).toBe(true);
    expect(best([atLeast("d", 3, [remove("lio", "alpha", 1)], [remove("sae", "echo", 1)])])).toBe(true);
    expect(best([atLeast("d", 3, [add("sae", "alpha", 3), add("lio", "charlie", 1)])])).toBe(false);
    expect(best([atLeast("d", 3, [add("sae", "alpha", 1), score("sae", 1)])])).toBe(true);
    expect(best([atLeast("d", 3, [add("sae", "alpha", 3), score("lio", 1)])])).toBe(false);
  });

  it("it only reads: a frozen state and frozen steps give the same answers", () => {
    const frozen = deepFreeze(game());
    expect(best(deepFreeze(drugWar("echo")), "d", "lio", none, frozen)).toBe(false);
    expect(best(deepFreeze(copyJson(VOTES)), "d", "lio", answers(false, true), frozen)).toBe(true);
  });

  it("anything it cannot weigh counts as not best, so the redraw happens as before", () => {
    expect(oneIsBest(game(), "lio", "lio", undefined, SARS_HIDES, none)).toBe(false);
    expect(best([marker("drew", "d")])).toBe(false);
    expect(best([atLeast("d", 3, [{ op: "escalate", by: 1 }])])).toBe(false);
    expect(best([atLeast("d", 3, [{ op: "revealHand", side: "sae" }])])).toBe(false);
    expect(best([atLeast("d", 3, [atTurnEnd([spend("sae", 1), spend("lio", 1)])])])).toBe(false);
    expect(best([{ op: "drawContingency", side: "lio", bind: "d" }, ...OWN])).toBe(false);
  });

  it("only the numbers the deck holds count: a deck of 1s and 2s leaves a 3-or-more test nothing to change", () => {
    const low = copyJson(game());
    low.public.contingency.lio.cards = [1, 1, 2, 2];
    expect(best(OWN, "d", "lio", none, low)).toBe(true);
  });
});

/** Runs `steps` as the event of the neutral card n1, played by LIO. */
function event(start: GameState, steps: Step[]) {
  const r = startProgram(ruleset, start, steps, "n1", "lio");
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

const used = (state: GameState) => (state.public.abilities!.lio as { used: number }).used;
const TWO_ONES: Setup = { ...mapSetup(), contingency: { ...mapSetup().contingency, lio: [1, 1, 2, 3, 4, 4] } };

describe("Resilient institutions skips a draw whose 1 is LIO's best, as it skips the crisis draw", () => {
  it("a penalty on 3 or more: LIO's 1 stands, with no redraw event, and the turn's use is left", () => {
    const done = event(game(), [{ op: "drawContingency", side: "player", bind: "d", madeFor: "lio" }, ...PENALTY]);
    expect(drawn(done.events)).toEqual(["lio:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(used(done.state)).toBe(0);
    expect(done.events.some((e) => e.kind === "modifierStarted")).toBe(false);
  });

  it("SARS's shape when LIO hides: LIO's 1 stands, and a later ordinary 1 in the same turn is still redrawn", () => {
    const start = drawsNext(game(TWO_ONES), "lio", [1, 1, 4]);
    const steps: Step[] = [
      { op: "drawContingency", side: "player", bind: "dLio", madeFor: "lio" },
      ...SARS_HIDES,
      { op: "drawContingency", side: "player", bind: "d", madeFor: "lio" },
      ...OWN,
    ];
    const done = event(start, steps);
    expect(drawn(done.events)).toEqual(["lio:1", "lio:1", "lio:4"]);
    expect(redraws(done.events)).toEqual([
      { kind: "abilityRedraw", visibility: "public", side: "lio", deck: "lio", setAside: 1 },
    ]);
    expect(used(done.state)).toBe(1);
  });

  it("an ordinary draw where a higher number helps LIO: its 1 is still set aside and LIO draws again", () => {
    const done = event(game(), [{ op: "drawContingency", side: "player", bind: "d", madeFor: "lio" }, ...OWN]);
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toHaveLength(1);
    expect(used(done.state)).toBe(1);
  });

  it("South Africa Votes's shape when only SAE courts: LIO's 1 stands, SAE adds nothing, and the use is left", () => {
    const before = game();
    const steps: Step[] = [
      { op: "drawContingency", side: "player", bind: "d" },
      atLeast("d", 3, [add("sae", "delta", 3)]),
    ];
    const done = event(before, steps);
    expect(drawn(done.events)).toEqual(["lio:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(used(done.state)).toBe(0);
    expect(done.state.public.influence).toEqual(before.public.influence);
  });

  it("Mexican Drug War's shape where only SAE stands: LIO's 1 is set aside, and the 4 adds LIO's influence", () => {
    const done = event(game(), [{ op: "drawContingency", side: "player", bind: "d" }, ...drugWar("echo")]);
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toHaveLength(1);
    expect(used(done.state)).toBe(1);
    expect(done.state.public.influence?.find((e) => e.country === "echo")).toEqual({ country: "echo", lio: 1, sae: 3 });
  });
});
