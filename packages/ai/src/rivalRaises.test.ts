// Medium's crisis check counts the rival's raises that may come before its own (follow-ups of #958): an intervention in
// a battleground in a spend the card's event gives the rival before the card's raise, and the rival's opening
// intervention after an opening pick. Both are read from the public state only.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { legalAnswers, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, PlayerView, Ruleset, Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { seededRandom } from "./random.ts";
import { expectedCrisisCost, rivalCanRaise, safetyScore } from "./safety.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { applyTo } from "./test/testGames.ts";
import type { TestState } from "./test/testGames.ts";
import { rivalSpendsBeforeRaise } from "./unseen.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

// y1 is SAE's card: SAE spends 2 points, then the event raises Escalation by 1. y2 raises first, then SAE spends.
const y1: CardDef = {
  id: "y1",
  era: "test",
  ops: 2,
  affiliation: "sae",
  effect: [
    { op: "spendPoints", side: "sae", amount: 2 },
    { op: "escalate", by: 1 },
  ],
};
const y2: CardDef = { ...y1, id: "y2", effect: [y1.effect[1]!, y1.effect[0]!] };
const rules: Ruleset = { ...escalationRuleset, cards: [...escalationRuleset.cards, y1, y2] };

const crisis = -MEDIUM_WEIGHTS.crisis;
const pick = (id: string): AnswerValue => ({ kind: "chooseCard", card: id });
const points = (id: string): AnswerValue => ({ kind: "playCardAs", card: id, as: "points" });
const card = (id: string): CardDef => rules.cards.find((c) => c.id === id)!;

// On the test map LIO starts with influence in the battlegrounds test-a1, test-b1 and test-c1, and SAE in test-c1,
// test-e1 and test-f1. Escalation 4 closes test-c and test-f; 3 closes test-c.
type Influence = NonNullable<PlayerView["public"]["influence"]>;

/** `side`'s view of a test map game at Escalation `level`, holding `hand`, two plays a turn, none made. */
function viewAt(side: Side, level: number, hand: string[], influence?: Influence): PlayerView {
  const view = viewFor(newMapGame(2), side);
  const pub = { ...view.public, escalation: level, playsPerTurn: 2, playsMade: 0 };
  return { ...view, public: influence ? { ...pub, influence } : pub, mine: { ...view.mine!, hand } } as PlayerView;
}

/** `view`'s influence with `side`'s taken off `countries`. */
const without = (view: PlayerView, side: Side, countries: string[]): Influence =>
  view.public.influence!.map((e) => (countries.includes(e.country) ? { ...e, [side]: 0 } : e));

const score = (view: PlayerView, side: Side, id: string, answer: AnswerValue) =>
  safetyScore(rules, view, side, card(id), answer, MEDIUM_WEIGHTS);

describe("rivalSpendsBeforeRaise", () => {
  it("counts the rival's spend that comes before the card's raise, for whichever side runs the event", () => {
    expect(rivalSpendsBeforeRaise(y1, "lio")).toBe(1);
    expect(rivalSpendsBeforeRaise(y1, "sae")).toBe(0);
    expect(rivalSpendsBeforeRaise(y2, "lio")).toBe(0);
  });

  it("skips a spend that only places influence, which never raises Escalation (#1106)", () => {
    const placing = { op: "spendPoints", side: "sae", amount: 2, placeOnly: true } as const;
    expect(rivalSpendsBeforeRaise({ ...y1, effect: [placing, y1.effect[1]!] }, "lio")).toBe(0);
  });

  it("takes an if's worse branch, counts a forEach body once and skips a trigger's steps, which run later", () => {
    const sae = { op: "spendPoints", side: "sae", amount: 1 } as const;
    const raise = { op: "escalate", by: 1 } as const;
    const yes = { op: "yes", var: "a" } as const;
    const withEffect = (effect: CardDef["effect"]): CardDef => ({ ...y1, effect });
    expect(
      rivalSpendsBeforeRaise(withEffect([{ op: "if", cond: yes, then: [sae, sae], else: [sae] }, raise]), "lio"),
    ).toBe(2);
    expect(
      rivalSpendsBeforeRaise(withEffect([{ op: "forEach", over: ["x", "y"], bind: "b", do: [sae] }, raise]), "lio"),
    ).toBe(1);
    const trigger: Step = { op: "trigger", hook: "turnEnd", do: [sae], duration: { kind: "turnEnd" } };
    expect(rivalSpendsBeforeRaise(withEffect([trigger, raise]), "lio")).toBe(0);
  });

  it("reads the first deck's cards: SAE spends before e1-sae-004's raise, and a lowering card counts nothing", () => {
    const real = (id: string) => FIRST_DECK_RULESET.cards.find((c) => c.id === id)!;
    expect(rivalSpendsBeforeRaise(real("e1-sae-004"), "lio")).toBe(1);
    expect(rivalSpendsBeforeRaise(real("e1-sae-004"), "sae")).toBe(0);
    expect(rivalSpendsBeforeRaise(real("e1-lio-002"), "sae")).toBe(0);
  });
});

describe("a card whose event lets the rival spend points before its own raise", () => {
  it("at 4, LIO playing SAE's y1 for points is charged a crisis: SAE may intervene in a battleground first", () => {
    const view = viewAt("lio", 4, ["y1", "x6"]);
    expect(rivalCanRaise(view.public, "lio")).toBe(true);
    expect(score(view, "lio", "y1", points("y1"))).toBeCloseTo(crisis * expectedCrisisCost(view, "lio"));
  });

  it("is not charged when LIO has no influence in a battleground SAE may intervene in", () => {
    // test-c1 is still LIO's, but Escalation 4 has closed its region.
    const base = viewAt("lio", 4, ["y1", "x6"]);
    const view = viewAt("lio", 4, ["y1", "x6"], without(base, "lio", ["test-a1", "test-b1"]));
    expect(rivalCanRaise(view.public, "lio")).toBe(false);
    expect(score(view, "lio", "y1", points("y1"))).toBeGreaterThanOrEqual(0);
  });

  it("is not charged when the card raises Escalation before the rival spends (y2)", () => {
    expect(score(viewAt("lio", 4, ["y2", "x6"]), "lio", "y2", points("y2"))).toBeGreaterThanOrEqual(0);
  });

  it("the engine agrees: LIO plays y1 for points at 4, SAE intervenes in test-a1, and the +1 is LIO's crisis", () => {
    let state: TestState | null = null;
    playEasy(escalationRuleset, newMapGame(2), EASY_WEIGHTS, seededRandom(2), {
      applied: (before) => {
        if (state === null && before.public.pending.some((d) => d.kind === "playCardAs" && d.side === "lio"))
          state = before;
      },
    });
    const found = state as TestState | null;
    if (found === null) throw new Error("no LIO play in the game");
    const influence = found.public.influence!.map((e) => (e.country === "test-a1" ? { ...e, lio: 2 } : e));
    const start: TestState = {
      ...found,
      public: { ...found.public, escalation: 4, influence },
      private: { ...found.private, lio: { ...found.private.lio, hand: ["y1", "x6"] } },
    };
    const lioAnswers = (from: TestState, value: AnswerValue): TestState =>
      applyTo(rules, from, { decisionId: from.public.pending.find((d) => d.side === "lio")!.id, side: "lio", value })
        .state;
    // LIO plays y1 for points and has its event happen first, so SAE's spend comes before the +1.
    const played = lioAnswers(lioAnswers(start, points("y1")), { kind: "rivalEventOrder", event: "before" });
    expect(played.public.escalation).toBe(4);
    const spend = played.public.pending.find((d) => d.side === "sae")!;
    const intervene = legalAnswers(rules, played, "sae").find(
      (a) => a.kind === "chooseAction" && a.action === "intervene" && a.country === "test-a1",
    )!;
    const { events } = applyTo(rules, played, { decisionId: spend.id, side: "sae", value: intervene });
    expect(
      events.filter((e) => e.kind === "escalationCrisis").map((e) => e.kind === "escalationCrisis" && e.side),
    ).toEqual(["lio"]);
  });
});

describe("an opening pick leaves the rival's opening intervention on the track before the plays", () => {
  // SAE's view: x1 and x7 are LIO's +1 cards, whose events run whenever SAE plays them; x5 is SAE's card with no
  // event. SAE's plays are at counts 1 and 3.
  it("at 3, picking x5 and keeping only x1 and x7 is charged: LIO's opening may take it to 4, then 5 and 6", () => {
    const view = viewAt("sae", 3, ["x5", "x1", "x7"]);
    expect(rivalCanRaise(view.public, "sae")).toBe(true);
    expect(score(view, "sae", "x5", pick("x5"))).toBeCloseTo(crisis * expectedCrisisCost(view, "sae"));
  });

  it("is not charged when SAE has no influence in a battleground LIO may intervene in", () => {
    // test-c1 is SAE's too, but Escalation 3 has closed its region.
    const base = viewAt("sae", 3, ["x5", "x1", "x7"]);
    const view = viewAt("sae", 3, ["x5", "x1", "x7"], without(base, "sae", ["test-e1", "test-f1"]));
    expect(rivalCanRaise(view.public, "sae")).toBe(false);
    expect(score(view, "sae", "x5", pick("x5"))).toBeGreaterThanOrEqual(0);
  });

  it("playing x5 for points at 3 is not charged: a play sees the board, and no opening card is to come", () => {
    expect(score(viewAt("sae", 3, ["x5", "x1", "x7"]), "sae", "x5", points("x5"))).toBeGreaterThanOrEqual(0);
  });
});
