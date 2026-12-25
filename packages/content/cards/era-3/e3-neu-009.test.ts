// e3-neu-009 October 7 and Gaza 2023: both sides secretly press for a ceasefire or not. A side's answer decides what
// its rival gets: 1 point for placing influence if it presses; if not, 2 points for placing in the Middle East and
// North Africa, at most 1 in each country. If both press, Escalation drops by 1.
import { apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, CardId, Ruleset, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../../src/era1.ts";
import { scenarioSetup } from "../../src/scenario.ts";
import { SIX_REGION_MAP_SCENARIO } from "../../src/sixRegionMapScenario.ts";
import { bothSidesAsked } from "../../src/test/describeCard.ts";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e3-neu-009.json" with { type: "json" };

describeSixRegionCard(
  card,
  bothSidesAsked({
    yesYes: `
      points:sae:1
      points:lio:1
      escalation:2:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:1:0
    `,
    yesNo: `
      points:sae:1
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noYes: `
      points:sae:2
      points:lio:1
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
    noNo: `
      points:sae:2
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  }),
);

const REGION = "middle-east-north-africa";
const IN_REGION: readonly string[] = SIX_REGION_MAP_SCENARIO.map!.countries.filter((c) => c.region === REGION).map(
  (c) => c.id,
);
/** Both sides hold 1 in two countries of the region and in one outside it. */
const BOARD = ["iran", "syria", "poland"].map((country) => ({ country, lio: 1, sae: 1 }));

/** The game at `side`'s first placing from the card's points, both sides having answered `yes`. */
function firstPlacing(side: Side, yes: Record<Side, boolean>) {
  const def = cardDef(cardSchema.parse(card));
  const filler = (of: Side, n: number): CardDef => ({
    id: `fill-${of}-${n}`,
    era: "era-1",
    ops: 2,
    affiliation: of,
    effect: [],
  });
  const fill = (of: Side): CardDef[] => [1, 2, 3, 4].map((n) => filler(of, n));
  const deck = [1, 2].map((n) => ({ ...filler("lio", n), id: `deck-${n}` }));
  const ruleset: Ruleset = { id: "card-test", cards: [...fill("lio"), ...fill("sae"), ...deck, def] };
  const { map, contingency } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  const board = { ...map!, startingInfluence: BOARD.map((entry) => ({ ...entry })) };
  delete board.opening;
  const ids = (cards: CardDef[]): CardId[] => cards.map((c) => c.id);
  const made = createGame(
    ruleset,
    {
      seedHash: seedHash("card-test"),
      hands: { lio: [...ids(fill("lio")), def.id], sae: ids(fill("sae")) },
      deck: ids(deck),
      turns: 1,
      playsPerTurn: 2,
      handSize: 3,
      contingency: contingency!,
      firstEra: "era-1",
      map: board,
    },
    "card-test",
  );
  if (!made.ok) throw new Error(`createGame failed: ${made.error.code}`);
  let state = made.value.state;
  for (let guard = 0; guard < 20; guard++) {
    const d = state.public.pending[0]!;
    if (d.kind === "placeInfluence" && d.side === side && state.public.stack.length > 0) {
      return { ruleset, state, decision: d };
    }
    const spare = state.private[d.side].hand.find((id) => id.startsWith("fill-"))!;
    let value: AnswerValue;
    if (d.kind === "chooseCard") value = { kind: "chooseCard", card: spare };
    else if (d.kind === "yesNo") value = { kind: "yesNo", yes: yes[d.side] };
    else if (d.kind !== "playCardAs") value = legalAnswers(ruleset, state, d.side)[0]!;
    else if (d.side === "lio") value = { kind: "playCardAs", card: def.id, as: "event" };
    else value = { kind: "playCardAs", card: spare, as: "points" };
    const applied = apply(ruleset, state, { decisionId: d.id, side: d.side, value });
    if (!applied.ok) throw new Error(`answer rejected: ${applied.error.code}`);
    state = applied.value.state;
  }
  throw new Error(`${side} was never offered the card's points`);
}

describe.each<[Side, Record<Side, boolean>]>([
  ["sae", { lio: false, sae: true }],
  ["lio", { lio: true, sae: false }],
])("e3-neu-009: the 2 points %s gets when its rival does not press", (side, yes) => {
  it("go only into the Middle East and North Africa, and a second one in the same country is refused", () => {
    const { ruleset, state, decision } = firstPlacing(side, yes);
    const offered = legalAnswers(ruleset, state, side).map((a) => (a.kind === "placeInfluence" ? a.country : a.kind));
    expect(offered).toContain("iran");
    expect(offered).toContain("syria");
    expect(offered.filter((country) => !IN_REGION.includes(country))).toEqual([]);
    const inIran = { decisionId: decision.id, side, value: { kind: "placeInfluence", country: "iran" } } as const;
    // The rival holds no control there with 1 to 1, so the first placing costs 1 and the second point is still left.
    const first = apply(ruleset, state, inIran);
    if (!first.ok) throw new Error(`answer rejected: ${first.error.code}`);
    const next = first.value.state.public.pending[0]!;
    expect([next.kind, next.side]).toEqual(["placeInfluence", side]);
    const again = apply(ruleset, first.value.state, { ...inIran, decisionId: next.id });
    expect(again.ok).toBe(false);
    const inSyria = { decisionId: next.id, side, value: { kind: "placeInfluence", country: "syria" } } as const;
    expect(apply(ruleset, first.value.state, inSyria).ok).toBe(true);
  });
});

it("e3-neu-009 is a neutral Ops 2 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["neutral", 2, "October 7 and Gaza 2023"]);
});
