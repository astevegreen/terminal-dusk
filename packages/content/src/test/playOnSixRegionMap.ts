// Test helper: plays one card for its event on the six-region map, on a board the test sets, and tells the story in
// playCard's words. playCard's `map` is the 12-country test map, where a fixed change of influence in a named country
// does nothing (#1106), so the cards with such a step are played here. The card need not be in the deck yet.
// It tells a card's story (playOnSixRegionMap), lists what its spends offer (offersOnSixRegionMap) or gives every event
// of the play (eventsOnSixRegionMap), for what the story leaves out, such as the regions' score.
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
import type { EarlierCard, PlayOptions } from "./playCard.ts";

export type SixRegionOptions = {
  /** All the influence on the board when the turn starts. */
  board?: readonly { country: string; lio: number; sae: number }[];
  /** What each side answers when its yes/no question comes up. A missing answer fails the test. */
  yes?: Partial<Record<Side, boolean>>;
  /** SAE holds the card and plays it for its points, the event first. Default: its own side plays it for its event. */
  saePlaysForPoints?: true;
  /** LIO holds the card and plays it for its points, the event first: how LIO plays a card of SAE's. */
  lioPlaysForPoints?: true;
  /** LIO holds the card and picks it as its lead card: the other way LIO plays a card of SAE's. */
  lioLeadsWith?: true;
  /** SAE holds the card and picks it as its lead card. */
  saeLeadsWith?: true;
  /** LIO plays its other (filler) cards for their events, which do nothing. Default: for points. */
  lioPlaysEvents?: true;
  /** The tech race marker starts on LIO's side at Hypersonics, so LIO has its extra play at each turn's end. */
  lioHoldsHypersonics?: true;
  /** The game has one more turn after the card's, and the story runs on through it. */
  turnAfter?: true;
  /** The side that plays a neutral card under test for its event. Default: LIO. Only for neutral cards. */
  playedBy?: Side;
  /** What SAE's other cards are worth, so each of its spends for points. Default: 2. */
  saeOps?: 1;
  /** Gives both sides Resilient institutions, once a turn (docs/design/sides.md), as playCard does. */
  resilient?: true;
  /** The number on top of every Contingency deck, so the draw is known. Default: the map scenario's decks. */
  draw?: number;
  /** The first numbers drawn from every Contingency deck, in order. Not together with `draw`. */
  draws?: readonly number[];
  /**
   * Real cards played for their events before the card, one per earlier turn of the same game, each by its own side
   * (LIO for a neutral card), so the card can read a lasting tag they set, as playCard's `before`. The story leaves
   * their turns out.
   */
  before?: PlayOptions["before"];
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

const ownerOf = (def: CardDef): Side => (def.affiliation === "sae" ? "sae" : "lio");

/** A card of an earlier turn, with the answers to its own questions. */
type Earlier = { def: CardDef; yes: EarlierCard["yes"] };

/** The real cards of `before`, the card under test refused. */
function earlierCards(before: NonNullable<PlayOptions["before"]>, def: CardDef): Earlier[] {
  return before.map((entry) => {
    const { card: id, yes } = typeof entry === "string" ? { card: entry, yes: undefined } : entry;
    const card = id === def.id ? undefined : FIRST_DECK_CARDS.find((c) => c.id === id);
    if (card === undefined) throw new Error(`${id} cannot be played before ${def.id}`);
    return { def: cardDef(card), yes };
  });
}

const decksOf = (draw: number | undefined) =>
  draw === undefined ? undefined : { lio: [draw, draw, draw], sae: [draw, draw, draw], world: [draw, draw, draw] };

/** The game the card is played in, one turn after the `earlier` cards' turns: no opening placement and no abilities. */
function start(def: CardDef, options: SixRegionOptions, holder: Side, earlier: readonly CardDef[]) {
  // Each turn uses three cards of each hand (a lead card and two plays); four are left for the last turn.
  const turns = earlier.length + (options.turnAfter === true ? 2 : 1);
  const fill = SIDES.flatMap((side) => Array.from({ length: 1 + 3 * turns }, (_, i) => filler(side, i + 1))).map(
    (card) => (card.affiliation === "sae" && options.saeOps ? { ...card, ops: options.saeOps } : card),
  );
  const deck = [1, 2].map((n) => ({ ...filler("lio", n), id: `deck-${n}`, affiliation: "neutral" as const }));
  // The real cards are in the ruleset too, held by nobody: the engine refuses a card that reads a lasting tag no card sets.
  const others = FIRST_DECK_CARDS.filter((card) => card.id !== def.id).map(cardDef);
  const ruleset: Ruleset = { id: "card-test", cards: [...fill, ...deck, ...others, def] };
  const handOf = (side: Side): CardId[] => [
    ...fill.filter((card) => card.affiliation === side).map((card) => card.id),
    ...earlier.filter((card) => ownerOf(card) === side).map((card) => card.id),
    ...(holder === side ? [def.id] : []),
  ];
  const { map, contingency } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  if (options.draw !== undefined && options.draws !== undefined) throw new Error("give draw or draws, not both");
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
      turns,
      playsPerTurn: 2,
      handSize: 3,
      contingency: order ? { lio: order, sae: order, world: order } : (decksOf(options.draw) ?? contingency!),
      ...(options.resilient ? { abilities: { lio: RESILIENT, sae: RESILIENT } } : {}),
      firstEra: "era-1",
      map: { ...board, startingInfluence: (options.board ?? []).map((entry) => ({ ...entry })) },
    },
    "card-test",
  );
  if (!made.ok) throw new Error(`createGame failed: ${made.error.code}`);
  let { state } = made.value;
  if (options.lioHoldsHypersonics === true) state.public.techRace!.marker = -3; // LIO's side of the track is below 0.
  if (order) {
    // createGame shuffles each deck; stack it in the order asked instead. Same cards, so the public view still fits.
    const stacked = { lio: [...order], sae: [...order], world: [...order] };
    state = { ...state, secret: { ...state.secret, contingency: stacked } };
  }
  return { ruleset, state };
}

/** A decision about spending points, during the play of the card under test or by a program it left waiting. */
export type Offer = {
  side: Side;
  /**
   * What the side may answer: at the action menu "place", "intervene <country>" and "realign"; at a placement or a
   * realignment, the countries (or "stop").
   */
  answers: string[];
  /** Whether the engine takes `value` here. */
  accepts: (value: AnswerValue) => boolean;
};

function answerText(value: AnswerValue): string {
  if (value.kind === "chooseAction") return value.action === "intervene" ? `intervene ${value.country}` : value.action;
  if (value.kind === "placeInfluence") return value.country;
  if (value.kind === "realign") return value.country ?? "stop";
  throw new Error(`${value.kind} spends no points`);
}

const SPENDING: ReadonlySet<string> = new Set(["chooseAction", "placeInfluence", "realign"]);

/** LIO's uses of Resilient institutions so far, when these events set a draw aside. */
function usesAfter(events: readonly GameEvent[], lio: unknown): number | undefined {
  return events.some((e) => e.kind === "abilityRedraw") ? (lio as { used: number }).used : undefined;
}

/**
 * Plays card file `file`: the story from the moment the last turn's lead cards are in, the card's offers, and how many
 * times LIO had used Resilient institutions this turn once it last set a draw aside.
 */
function play(file: unknown, options: SixRegionOptions) {
  const def = cardDef(cardSchema.parse(file));
  let forPoints: Side | undefined;
  if (options.saePlaysForPoints) forPoints = "sae";
  if (options.lioPlaysForPoints) forPoints = "lio";
  let leader: Side | undefined = options.lioLeadsWith ? "lio" : undefined;
  if (options.saeLeadsWith) leader = "sae";
  const player: Side = leader ?? forPoints ?? options.playedBy ?? ownerOf(def);
  const earlier = earlierCards(options.before ?? [], def);
  const game = start(
    def,
    options,
    player,
    earlier.map((entry) => entry.def),
  );
  const { ruleset } = game;
  let { state } = game;
  const events: GameEvent[] = [];
  const offers: Offer[] = [];
  let redrawsUsed = 0;
  let playedIn = 0; // The latest turn whose card (an earlier one, or the card under test) has been played.
  let watching = false; // The card under test was the latest play.
  /** This turn's card, who plays it and how: an earlier card, or in the last turn the card under test. */
  const turnCard = () => {
    const before = earlier[state.public.turn - 1];
    if (before !== undefined) {
      return { card: before.def.id, by: ownerOf(before.def), as: "event", yes: before.yes, tested: false } as const;
    }
    const as = forPoints === undefined ? "event" : "points";
    // In the turn after the card's, nobody has a card to play but the fillers.
    const by = state.public.turn > earlier.length + 1 ? null : player;
    return { card: def.id, by, as, yes: options.yes, tested: true } as const;
  };
  /** The side's answer: the turn's card as its first play, a filler card for points otherwise. */
  const answerTo = (kind: string, side: Side): AnswerValue => {
    const spare = () => state.private[side].hand.find((card) => card.startsWith("fill-"))!;
    if (kind === "chooseCard") {
      if (side !== leader || state.public.turn !== earlier.length + 1) return { kind, card: spare() };
      playedIn = state.public.turn;
      return { kind, card: def.id };
    }
    if (kind === "yesNo") {
      const yes = turnCard().yes?.[side];
      if (yes === undefined) throw new Error(`${side} was asked a yes/no question the test did not answer`);
      return { kind, yes };
    }
    if (kind === "rivalEventOrder") return { kind, event: "before" };
    if (kind === "playCardAs") {
      const now = turnCard();
      watching = false;
      if (side !== now.by || playedIn === state.public.turn) {
        return { kind, card: spare(), as: side === "lio" && options.lioPlaysEvents === true ? "event" : "points" };
      }
      playedIn = state.public.turn;
      watching = now.tested;
      return { kind, card: now.card, as: now.as };
    }
    if (kind === "extraPlay") return { kind: "playCardAs", card: spare(), as: "points" };
    // Points are placed where the side may (the first legal answer), never used to realign.
    return legalAnswers(ruleset, state, side).find((a) => !(a.kind === "chooseAction" && a.action === "realign"))!;
  };
  for (let guard = 0; guard < 60 * (earlier.length + 2) && state.public.status.kind !== "over"; guard++) {
    const decision = state.public.pending[0]!;
    const { id: decisionId, side } = decision;
    const { turn } = state.public;
    // A spend the card left for the turn's end comes after other plays: its program still waits on the stack.
    const fromCard = state.public.stack.some((frame) => frame.kind === "program" && frame.source === def.id);
    if ((watching || fromCard) && SPENDING.has(decision.kind)) {
      const at = state;
      offers.push({
        side,
        answers: legalAnswers(ruleset, at, side).map(answerText),
        accepts: (value) => apply(ruleset, at, { decisionId, side, value }).ok,
      });
    }
    const answer: Answer = { decisionId, side, value: answerTo(decision.kind, side) };
    const applied = apply(ruleset, state, answer);
    if (!applied.ok) throw new Error(`answer rejected: ${applied.error.code}`);
    state = applied.value.state;
    // Both lead cards are in: what follows, a lead card's own event too, is the story.
    if (decision.kind === "chooseCard" && side === "sae" && turn <= earlier.length + 1) events.length = 0;
    events.push(...applied.value.events);
    redrawsUsed = usesAfter(applied.value.events, state.public.abilities?.lio) ?? redrawsUsed;
  }
  if (playedIn !== earlier.length + 1) throw new Error(`${def.id} was never played`);
  return { events, offers, redrawsUsed };
}

/** Plays card file `file` and returns the story from the moment the last turn's lead cards are in. */
export function playOnSixRegionMap(file: unknown, options: SixRegionOptions = {}): string[] {
  return story(play(file, options).events);
}

/** Every event of the card's play, from the moment the last turn's lead cards are in to the turn's end. */
export function eventsOnSixRegionMap(file: unknown, options: SixRegionOptions = {}): GameEvent[] {
  return play(file, options).events;
}

/** LIO's uses of Resilient institutions in the card's turn, read just after the latest draw it set aside. */
export function redrawsUsedOnSixRegionMap(file: unknown, options: SixRegionOptions): number {
  return play(file, options).redrawsUsed;
}

/** What each spending decision of the card's play offers, in order (of a points play too, when a rival plays it). */
export function offersOnSixRegionMap(file: unknown, options: SixRegionOptions = {}): Offer[] {
  return play(file, options).offers;
}

/** Card file `file` with every limit taken off its spends, to show what a limit closes. */
export function withoutSpendLimits(file: unknown): unknown {
  return JSON.parse(JSON.stringify(file), (_, value: unknown) => {
    if (value === null || typeof value !== "object" || !("op" in value) || value.op !== "spendPoints") return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "in" && key !== "placeOnly"));
  });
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
