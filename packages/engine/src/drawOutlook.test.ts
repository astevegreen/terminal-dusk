// #1201: in a card's event, Resilient institutions does not redraw a 1 when a 1 is at least as good for the side as
// any other number the draw could show (docs/design/sides.md, owner's plan decision 8: "I approve all
// recommendations"), as with the crisis draw: no abilityRedraw, and the turn's use is left. The programs below copy
// the shapes of the cards named in the decision; the real cards are played in their own card tests.
import { describe, expect, it } from "vitest";
import { copyJson } from "./copy.ts";
import { oneIsBest } from "./drawOutlook.ts";
import type { GameState, Setup, Side, Step, VarValue } from "./index.ts";
import { startProgram } from "./stack.ts";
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

/** Tariff Shock (e3-neu-008) after its draw: 3 or more, LIO's spends are worth 1 less; then SAE's own choice. */
const TARIFF: Step[] = [
  atLeast("d", 3, [lessOps("lio")]),
  { op: "choose", who: "sae", decision: { kind: "yesNo" }, bind: "w" },
  {
    op: "if",
    cond: { op: "yes", var: "w" },
    then: [spend("sae", 1), lessOps("sae")],
    else: [atTurnEnd([spend("sae", 1)])],
  },
];
/** SARS (e2-neu-003) after LIO's draw when LIO hides: 3 or more, SAE spends 1 at turn end. */
const SARS_HIDES: Step[] = [atLeast("dLio", 3, [atTurnEnd([spend("sae", 1)])])];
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
/** An LIO card's own draw (as e2-lio-014): 3 or more, LIO spends 1; otherwise SAE does. */
const OWN: Step[] = [atLeast("d", 3, [spend("lio", 1)], [spend("sae", 1)])];

const answers =
  (lio: boolean, sae: boolean) =>
  (name: string): VarValue | undefined =>
    name === "v" ? { lio, sae } : undefined;
const none: (name: string) => VarValue | undefined = () => undefined;
const best = (rest: Step[], bind = "d", side: Side = "lio", lookup = none, state: GameState = game()) =>
  oneIsBest(state, side, "lio", bind, rest, lookup);

describe("oneIsBest: whether a 1 is at least as good for the side as any other number", () => {
  it("Tariff Shock: a 1 is LIO's best result (no penalty), whatever SAE chooses after", () => {
    expect(best(TARIFF)).toBe(true);
  });

  it("SARS when LIO hides: a 1 is LIO's best result (no point for SAE)", () => {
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

  it("it asks for the side whose redraw it is: for SAE, LIO's penalty on 3 or more makes a 1 not SAE's best", () => {
    expect(best(TARIFF, "d", "sae")).toBe(false);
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
  it("Tariff Shock's shape: LIO's 1 stands, with no redraw event, and the turn's use is left", () => {
    const done = event(game(), [{ op: "drawContingency", side: "player", bind: "d", madeFor: "lio" }, ...TARIFF]);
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
});
