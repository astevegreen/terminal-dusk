// Resilient institutions in a card's event follows whose play it is (docs/design/contingency-deck.md, "Whose
// bonuses apply"; docs/design/sides.md). The redraw covers a draw only from LIO's own deck, in a card LIO played.
// A draw from SAE's deck in LIO's card (e2-lio-011) never redraws, nor does the World deck
// standing in for SAE's when LIO plays SAE's card (owner, 26 Nov 2026: "No redraw"); a card SAE played never
// redraws, even from LIO's deck; when both sides draw, only the player's draw can ("LIO's own draw only"). Draws outside card events: resilientRedrawCallers.test.ts.
import { describe, expect, it } from "vitest";
import type { CardId, GameState, Setup, Side, Step } from "./index.ts";
import { startProgram } from "./stack.ts";
import { SCORING } from "./test/credibility.ts";
import { answerYesNo, marker, markers, ruleset } from "./test/game.ts";
import { mapSetup, testMap } from "./test/map.ts";
import { drawn, drawsNext, game, redraws } from "./test/redraw.ts";

/** Both sides with Resilient institutions, to show it is the player's that applies, never the deck owner's. */
const BOTH: NonNullable<Setup["abilities"]> = {
  lio: { id: "resilientInstitutions", perTurn: 1 },
  sae: { id: "resilientInstitutions", perTurn: 1 },
};

/** A World deck that can show a 1 then a 4. */
const WORLD: Setup = { ...mapSetup(), contingency: { ...mapSetup().contingency, world: [1, 1, 2, 3, 4, 4] } };

/** A LIO deck with two 1s, so LIO can draw a 1 again after its redraw. */
const TWO_ONES: Setup = { ...mapSetup(), contingency: { ...mapSetup().contingency, lio: [1, 1, 2, 3, 4, 4] } };

const draw = (side: Side | "player", bind: string, madeFor?: Side): Step[] => [
  madeFor === undefined ? { op: "drawContingency", side, bind } : { op: "drawContingency", side, bind, madeFor },
  marker(`drew-${bind}`, bind),
];

/** Runs `steps` as the event of `card`, played by `player`; `worldFor` is the card's owner when it is the rival's. */
function event(start: GameState, steps: Step[], card: CardId, player: Side, worldFor?: Side) {
  const r = startProgram(ruleset, start, steps, card, player, worldFor);
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

/** The test map with South Africa on it, a country of stability 2 where neither side has any influence yet. */
const SOUTH_AFRICA = mapSetup({
  ...testMap(),
  countries: [
    ...testMap().countries,
    { id: "south-africa", name: "South Africa", region: "south", stability: 2, neighbours: [] },
  ],
});

/** South Africa Votes's effect, step for step: both answer, then one draw from the player's deck settles both. */
const courts = (side: Side): Step => ({
  op: "if",
  cond: { op: "yes", var: "v", side },
  then: [
    {
      op: "if",
      cond: { op: "atLeast", var: "d", value: 3 },
      then: [{ op: "addInfluence", side, country: "south-africa", amount: 3 }],
    },
  ],
  else: [{ op: "spendPoints", side, amount: 1 }],
});
const VOTES: Step[] = [
  { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" },
  { op: "drawContingency", side: "player", bind: "d" },
  courts("lio"),
  courts("sae"),
];

const inSouthAfrica = (state: GameState) => state.public.influence!.find((e) => e.country === "south-africa");

/** LIO plays South Africa Votes and both sides answer; LIO's next draws are 1 then 4. */
function votes(lio: boolean, sae: boolean) {
  const asked = event(game(SOUTH_AFRICA), VOTES, "n1", "lio");
  const first = answerYesNo(asked.state, lio, ruleset, "lio");
  return answerYesNo(first.state, sae, ruleset, "sae");
}

const used = (state: GameState, side: Side) => (state.public.abilities![side] as { used: number }).used;
const redraw = (side: Side, deck: string) => ({
  kind: "abilityRedraw",
  visibility: "public",
  side,
  deck,
  setAside: 1,
});

describe("Resilient institutions in a card's event", () => {
  it("LIO plays SAE's card: its draw from SAE's deck comes from the World deck and is not redrawn", () => {
    const start = drawsNext(game(WORLD), "world", [1, 4]);
    const done = event(start, draw("sae", "n"), "s1", "lio", "sae");
    expect(drawn(done.events)).toEqual(["world:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(markers(done.events)).toEqual(["drew-n:1"]);
    expect(used(done.state, "lio")).toBe(0);
  });

  it("SAE plays LIO's card: the World deck stands in for LIO's and nothing is redrawn", () => {
    const start = drawsNext(game(WORLD), "world", [1, 4]);
    const done = event(start, draw("lio", "n"), "l1", "sae", "lio");
    expect(drawn(done.events)).toEqual(["world:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(used(done.state, "lio")).toBe(0);
  });

  it("SAE's own card drawing LIO's deck (for LIO's choice) is SAE's play: LIO's 1 stands", () => {
    const done = event(game(), draw("lio", "n"), "s1", "sae");
    expect(drawn(done.events)).toEqual(["lio:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(markers(done.events)).toEqual(["drew-n:1"]);
    expect(used(done.state, "lio")).toBe(0);
  });

  it("LIO plays SAE's card drawing LIO's deck (e2-sae-001): LIO's draw is redrawn", () => {
    const done = event(game(), draw("lio", "n"), "s1", "lio", "sae");
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
  });

  it("LIO's own card drawing SAE's deck (e2-lio-011): the draw is SAE's, so neither side redraws it", () => {
    const start = drawsNext(game(mapSetup(), ruleset, BOTH), "sae", [1, 4]);
    const done = event(start, draw("sae", "n"), "l1", "lio");
    expect(drawn(done.events)).toEqual(["sae:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(markers(done.events)).toEqual(["drew-n:1"]);
    expect([used(done.state, "lio"), used(done.state, "sae")]).toEqual([0, 0]);
  });

  it("a neutral card's draw from the player's deck: LIO's play is redrawn, SAE's play from SAE's deck is SAE's", () => {
    const lio = event(game(), draw("player", "n"), "n1", "lio");
    expect(drawn(lio.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(lio.events)).toEqual([redraw("lio", "lio")]);
    const start = drawsNext(game(mapSetup(), ruleset, BOTH), "sae", [1, 4]);
    const sae = event(start, draw("player", "n"), "n1", "sae");
    expect(drawn(sae.events)).toEqual(["sae:1", "sae:4"]);
    expect(redraws(sae.events)).toEqual([redraw("sae", "sae")]);
    expect(used(sae.state, "lio")).toBe(0);
  });

  // Stuxnet (e3-lio-001) and Neptune Spear (e3-lio-002) after their draws: a 1 gives SAE something and LIO nothing.
  const onDraw = (value: number, then: Step[], otherwise: Step[]): Step => ({
    op: "if",
    cond: { op: "atLeast", var: "d", value },
    then,
    else: otherwise,
  });
  const inAlpha = (side: Side, amount: number): Step => ({ op: "addInfluence", side, country: "alpha", amount });

  it("Stuxnet's shape: LIO's 1 is never its best, so it is redrawn and the 4 brings LIO's influence", () => {
    const steps = [onDraw(3, [inAlpha("lio", 3)], [{ op: "spendPoints", side: "sae", amount: 1 }])];
    const done = event(game(), [...draw("lio", "d"), ...steps], "l1", "lio");
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
    expect(done.state.public.influence!.find((e) => e.country === "alpha")).toMatchObject({ lio: 5, sae: 0 });
  });

  it("Neptune Spear's shape: LIO's 1 is redrawn, and the 4 moves the score towards LIO", () => {
    // The test map has no score track of its own: this game gets one.
    const before = game(mapSetup({ ...testMap(), scoring: SCORING }));
    const steps = [onDraw(4, [{ op: "moveScore", towards: "lio", by: 1 }], [inAlpha("sae", 2)])];
    const done = event(before, [...draw("lio", "d"), ...steps], "l1", "lio");
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
    expect(done.state.public.score).toBe(before.public.score! - 1);
    expect(done.state.public.influence).toEqual(before.public.influence);
  });

  it("when LIO's card makes both sides draw, only LIO's draw is redrawn, even with SAE's own redraw left", () => {
    const start = drawsNext(game(mapSetup(), ruleset, BOTH), "sae", [1, 4]);
    const done = event(start, [...draw("lio", "a"), ...draw("sae", "b")], "n1", "lio");
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4", "sae:1"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
    expect(markers(done.events)).toEqual(["drew-a:4", "drew-b:1"]);
    expect([used(done.state, "lio"), used(done.state, "sae")]).toEqual([1, 0]);
  });

  it("when SAE's card makes both sides draw, LIO's 1 stands: it is SAE's play", () => {
    const start = drawsNext(game(), "sae", [2]);
    const done = event(start, [...draw("lio", "a"), ...draw("sae", "b")], "n1", "sae");
    expect(drawn(done.events)).toEqual(["lio:1", "sae:2"]);
    expect(redraws(done.events)).toEqual([]);
    expect(used(done.state, "lio")).toBe(0);
  });

  it("a neutral card's draw from LIO's deck made for SAE (e3-neu-005): LIO plays it and SAE's draw is not redrawn", () => {
    const done = event(game(), draw("player", "n", "sae"), "n1", "lio");
    expect(drawn(done.events)).toEqual(["lio:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(markers(done.events)).toEqual(["drew-n:1"]);
    expect(used(done.state, "lio")).toBe(0);
  });

  it("a neutral card's draw made for LIO, the player, is still redrawn", () => {
    const done = event(game(), draw("player", "n", "lio"), "n1", "lio");
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
  });

  it("SAE plays a neutral card: its draw from SAE's deck made for LIO is not redrawn by either side", () => {
    const start = drawsNext(game(mapSetup(), ruleset, BOTH), "sae", [1, 4]);
    const done = event(start, draw("player", "n", "lio"), "n1", "sae");
    expect(drawn(done.events)).toEqual(["sae:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect([used(done.state, "lio"), used(done.state, "sae")]).toEqual([0, 0]);
  });

  it("one use a turn: after LIO's redraw in its play, LIO's next 1 stands", () => {
    const start = drawsNext(game(TWO_ONES), "lio", [1, 4, 1]);
    const done = event(start, [...draw("lio", "a"), ...draw("lio", "b")], "l1", "lio");
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4", "lio:1"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
    expect(markers(done.events)).toEqual(["drew-a:4", "drew-b:1"]);
    expect(used(done.state, "lio")).toBe(1);
  });

  // South Africa Votes (e1-neu-010): the board has nobody in South Africa, so SAE's 3 would take it on a 3 or more.
  it("South Africa Votes: LIO holds back and SAE courts, so a 1 is LIO's best result and stands", () => {
    const done = votes(false, true);
    expect(drawn(done.events)).toEqual(["lio:1"]);
    expect(redraws(done.events)).toEqual([]);
    expect(used(done.state, "lio")).toBe(0);
    expect(inSouthAfrica(done.state)).toEqual({ country: "south-africa", lio: 0, sae: 0 });
  });

  it("South Africa Votes: LIO courts and SAE holds back, so LIO's 1 is redrawn and LIO takes its 3", () => {
    const done = votes(true, false);
    expect(drawn(done.events)).toEqual(["lio:1", "lio:4"]);
    expect(redraws(done.events)).toEqual([redraw("lio", "lio")]);
    expect(inSouthAfrica(done.state)).toEqual({ country: "south-africa", lio: 3, sae: 0 });
  });
});
