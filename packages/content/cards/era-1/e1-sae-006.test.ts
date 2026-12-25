// e1-sae-006 Shanghai Five 1996: SAE gets 4 points that only place influence, in the five countries of the club. It
// reads no tag, asks nothing and takes no influence away.
import { apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, CardId, Ruleset, Side } from "@terminal-dusk/engine";
import { expect, it } from "vitest";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../../src/era1.ts";
import { scenarioSetup } from "../../src/scenario.ts";
import { SIX_REGION_MAP_SCENARIO } from "../../src/sixRegionMapScenario.ts";
import { describeCard } from "../../src/test/describeCard.ts";
import { describeSixRegionCard } from "../../src/test/playOnSixRegionMap.ts";
import card from "./e1-sae-006.json" with { type: "json" };

const CLUB = ["kazakhstan", "kyrgyzstan", "tajikistan", "pakistan", "india"];

describeSixRegionCard(card, [
  {
    it: "when SAE plays it: 4 points, all at once",
    story: `
      points:lio:2
      points:sae:4
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

describeCard("e1-sae-006", "Shanghai Five 1996 played by LIO", [
  {
    it: "for points: SAE still gets its 4",
    map: true,
    rival: "points",
    story: `
      points:sae:4
      points:lio:3
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
  {
    it: "as LIO's lead card: SAE still gets its 4",
    map: true,
    rival: "opening",
    story: `
      points:sae:4
      points:lio:2
      points:sae:2
      points:lio:2
      points:sae:2
      escalation:2:1
    `,
  },
]);

/** The countries SAE is offered for the card's points, on a board where it can reach the whole club and more. */
function offered(): string[] {
  const def = cardDef(cardSchema.parse(card));
  const filler = (side: Side, n: number): CardDef => ({
    id: `fill-${side}-${n}`,
    era: "era-1",
    ops: 2,
    affiliation: side,
    effect: [],
  });
  const fill = (side: Side): CardDef[] => [1, 2, 3, 4].map((n) => filler(side, n));
  const deck = [1, 2].map((n) => ({ ...filler("lio", n), id: `deck-${n}` }));
  const ruleset: Ruleset = { id: "card-test", cards: [...fill("lio"), ...fill("sae"), ...deck, def] };
  const { map, contingency } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  const board = { ...map!, startingInfluence: [...CLUB, "ukraine"].map((country) => ({ country, lio: 0, sae: 1 })) };
  delete board.opening;
  const ids = (cards: CardDef[]): CardId[] => cards.map((c) => c.id);
  const made = createGame(
    ruleset,
    {
      seedHash: seedHash("card-test"),
      hands: { lio: ids(fill("lio")), sae: [...ids(fill("sae")), def.id] },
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
    if (d.kind === "placeInfluence" && d.side === "sae" && "countries" in d.options && state.public.stack.length > 0) {
      return [...d.options.countries].sort();
    }
    const spare = state.private[d.side].hand.find((id) => id.startsWith("fill-"))!;
    let value: AnswerValue;
    if (d.kind === "chooseCard") value = { kind: "chooseCard", card: spare };
    else if (d.kind !== "playCardAs") value = legalAnswers(ruleset, state, d.side)[0]!;
    else if (d.side === "sae") value = { kind: "playCardAs", card: def.id, as: "event" };
    else value = { kind: "playCardAs", card: spare, as: "points" };
    const applied = apply(ruleset, state, { decisionId: d.id, side: d.side, value });
    if (!applied.ok) throw new Error(`answer rejected: ${applied.error.code}`);
    state = applied.value.state;
  }
  throw new Error("SAE was never offered the card's points");
}

it("e1-sae-006: the points place influence only in the club's countries, though SAE reaches further", () => {
  expect(offered()).toEqual([...CLUB].sort());
});

it("e1-sae-006 is SAE's Ops 3 card, named with its year", () => {
  expect([card.affiliation, card.ops, card.text.name]).toEqual(["sae", 3, "Shanghai Five 1996"]);
});
