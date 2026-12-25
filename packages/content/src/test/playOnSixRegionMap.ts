// Test helper: plays one card for its event on the six-region map, on a board the test sets, and tells the story in
// playCard's words. playCard's `map` is the 12-country test map, where a fixed change of influence in a named country
// does nothing (#1106), so the cards with such a step are played here. The card need not be in the deck yet.
import { apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { Answer, AnswerValue, CardDef, CardId, GameEvent, Ruleset, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { cardSchema } from "../../schema/card.ts";
import { cardDef } from "../era1.ts";
import { FIRST_DECK_CARDS } from "../firstDeckRules.ts";
import { scenarioSetup } from "../scenario.ts";
import { SIX_REGION_MAP_SCENARIO } from "../sixRegionMapScenario.ts";
import { storyLines } from "./describeCard.ts";
import { story } from "./playCard.ts";

export type SixRegionOptions = {
  /** All the influence on the board when the turn starts. */
  board?: readonly { country: string; lio: number; sae: number }[];
  /** What each side answers when its yes/no question comes up. A missing answer fails the test. */
  yes?: Partial<Record<Side, boolean>>;
  /** SAE holds the card and plays it for its points, the event first. Default: its own side plays it for its event. */
  saePlaysForPoints?: true;
  /** What SAE's other cards are worth, so each of its spends for points. Default: 2. */
  saeOps?: 1;
  /** Gives both sides Resilient institutions, once a turn (docs/design/sides.md), as playCard does. */
  resilient?: true;
  /** The first numbers drawn from every Contingency deck, in order. Default: the scenario's decks. */
  draws?: readonly number[];
};

export type SixRegionCase = SixRegionOptions & { it: string; story: string };

const SIDES: readonly Side[] = ["lio", "sae"];
const RESILIENT = { id: "resilientInstitutions", perTurn: 1 } as const;
const filler = (side: Side, n: number): CardDef => ({
  id: `fill-${side}-${n}`,
  era: "era-1",
  ops: 2,
  affiliation: side,
  effect: [],
});

/** The one-turn game the card is played in: no opening placement and no abilities. */
function start(def: CardDef, options: SixRegionOptions, holder: Side) {
  const fill = SIDES.flatMap((side) => [1, 2, 3, 4].map((n) => filler(side, n))).map((card) =>
    card.affiliation === "sae" && options.saeOps ? { ...card, ops: options.saeOps } : card,
  );
  const deck = [1, 2].map((n) => ({ ...filler("lio", n), id: `deck-${n}`, affiliation: "neutral" as const }));
  // The real cards are in the ruleset too, held by nobody: the engine refuses a card that reads a lasting tag no card sets.
  const others = FIRST_DECK_CARDS.filter((card) => card.id !== def.id).map(cardDef);
  const ruleset: Ruleset = { id: "card-test", cards: [...fill, ...deck, ...others, def] };
  const handOf = (side: Side): CardId[] => [
    ...fill.filter((card) => card.affiliation === side).map((card) => card.id),
    ...(holder === side ? [def.id] : []),
  ];
  const { map, contingency } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  // The numbers asked for, then 1 to 6, as playCard's decks are.
  const order = options.draws && [...options.draws, 1, 2, 3, 4, 5, 6];
  const board = { ...map! };
  delete board.opening;
  const made = createGame(
    ruleset,
    {
      seedHash: seedHash("card-test"),
      hands: { lio: handOf("lio"), sae: handOf("sae") },
      deck: deck.map((card) => card.id),
      turns: 1,
      playsPerTurn: 2,
      handSize: 3,
      contingency: order ? { lio: order, sae: order, world: order } : contingency!,
      ...(options.resilient ? { abilities: { lio: RESILIENT, sae: RESILIENT } } : {}),
      firstEra: "era-1",
      map: { ...board, startingInfluence: (options.board ?? []).map((entry) => ({ ...entry })) },
    },
    "card-test",
  );
  if (!made.ok) throw new Error(`createGame failed: ${made.error.code}`);
  let { state } = made.value;
  if (order) {
    // createGame shuffles each deck; stack it in the order asked instead. Same cards, so the public view still fits.
    const stacked = { lio: [...order], sae: [...order], world: [...order] };
    state = { ...state, secret: { ...state.secret, contingency: stacked } };
  }
  return { ruleset, state };
}

/** Plays card file `file` and returns the story from the moment the turn's lead cards are in. */
export function playOnSixRegionMap(file: unknown, options: SixRegionOptions = {}): string[] {
  const def = cardDef(cardSchema.parse(file));
  const own: Side = def.affiliation === "sae" ? "sae" : "lio";
  const player: Side = options.saePlaysForPoints ? "sae" : own;
  const game = start(def, options, player);
  const { ruleset } = game;
  let { state } = game;
  const events: GameEvent[] = [];
  let played = false;
  /** The side's answer: the card under test as its first play, a filler card for points otherwise. */
  const answerTo = (kind: string, side: Side): AnswerValue => {
    const spare = () => state.private[side].hand.find((card) => card.startsWith("fill-"))!;
    if (kind === "chooseCard") return { kind, card: spare() };
    if (kind === "yesNo") {
      const yes = options.yes?.[side];
      if (yes === undefined) throw new Error(`${side} was asked a yes/no question the test did not answer`);
      return { kind, yes };
    }
    if (kind === "rivalEventOrder") return { kind, event: "before" };
    if (kind === "playCardAs") {
      if (side !== player || played) return { kind, card: spare(), as: "points" };
      played = true;
      return { kind, card: def.id, as: options.saePlaysForPoints ? "points" : "event" };
    }
    // Points are placed where the side may (the first legal answer), never used to realign.
    return legalAnswers(ruleset, state, side).find((a) => !(a.kind === "chooseAction" && a.action === "realign"))!;
  };
  for (let guard = 0; guard < 60 && state.public.status.kind !== "over"; guard++) {
    const decision = state.public.pending[0]!;
    const value = answerTo(decision.kind, decision.side);
    const answer: Answer = { decisionId: decision.id, side: decision.side, value };
    const applied = apply(ruleset, state, answer);
    if (!applied.ok) throw new Error(`answer rejected: ${applied.error.code}`);
    state = applied.value.state;
    events.push(...applied.value.events);
    if (decision.kind === "chooseCard" && decision.side === "sae") events.length = 0; // Both lead cards are in.
  }
  if (!played) throw new Error(`${def.id} was never played`);
  return story(events);
}

/** One `describe` block named after the card file, with one test per case. */
export function describeSixRegionCard(
  file: { id: string; text: { name: string } },
  cases: readonly SixRegionCase[],
): void {
  describe(`${file.id} ${file.text.name} on the six-region map`, () => {
    for (const { it: title, story: told, ...options } of cases) {
      it(title, () => {
        expect(playOnSixRegionMap(file, options)).toEqual(storyLines(told));
      });
    }
  });
}

/** A case's title and story. */
export type Told = readonly [title: string, story: string];

/**
 * A SAE card that asks LIO one yes/no question about a country: LIO says yes, then no, both holding 2 there, then no
 * holding nothing there. It also checks the card's side, Ops and name.
 */
export function describeLioChoiceCard(
  file: { id: string; affiliation: string; ops: number; text: { name: string } },
  [ops, name, country]: readonly [ops: number, name: string, country: string],
  [yes, no, bare]: readonly [Told, Told, Told],
): void {
  const board = [{ country, lio: 2, sae: 0 }];
  describeSixRegionCard(file, [
    { it: yes[0], board, yes: { lio: true }, story: yes[1] },
    { it: no[0], board, yes: { lio: false }, story: no[1] },
    { it: bare[0], yes: { lio: false }, story: bare[1] },
  ]);
  it(`${file.id} is SAE's Ops ${ops} card, named with its year`, () => {
    expect([file.affiliation, file.ops, file.text.name]).toEqual(["sae", ops, name]);
  });
}
