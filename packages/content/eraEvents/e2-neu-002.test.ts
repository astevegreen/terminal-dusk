// e2-neu-002 September 11 2001, the event that opens Era 2 (docs/design/cards/era-2.md): it happens by itself at the
// start of turn 4, after both hands are filled and before the lead cards. Played in the real base game on the
// six-region map, with the regions' points at 0 and no Credibility, so only the test moves the score.
import { apply, createGame, eventsFor, legalAnswers, seedHash, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, GameEvent, Setup, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { Scenario } from "../schema/scenario.ts";
import { ERA_1_CARDS } from "../src/era1.ts";
import { ERA_1_FREE_SCENARIO } from "../src/eraOneFreeScenario.ts";
import { FIRST_DECK_RULESET } from "../src/firstDeckRules.ts";
import { FIRST_DECK_SCENARIO } from "../src/firstDeckScenario.ts";
import { scenarioSetup } from "../src/scenario.ts";
import { SCENARIO_2025_2027 } from "../src/scenario2025To2027.ts";
import { SIX_REGION_MAP_SCENARIO } from "../src/sixRegionMapScenario.ts";

const EVENT = "e2-neu-002";
/** The card whose lasting tag raises the event's points (lastingTags.test.ts). */
const EMBASSY = "e1-neu-011";
const FOUR = ["afghanistan", "iraq", "pakistan", "saudi-arabia"];
const SIDES: readonly Side[] = ["lio", "sae"];

function setupFor(seed: string, played: Scenario = FIRST_DECK_SCENARIO): Setup {
  const map = scenarioSetup(SIX_REGION_MAP_SCENARIO).map!;
  delete map.opening;
  delete map.credibility;
  map.scoring = { ...map.scoring!, regions: map.scoring!.regions.map((r) => ({ ...r, present: 0, ahead: 0, all: 0 })) };
  return {
    seedHash: seedHash(seed),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((card) => card.id),
    ...scenarioSetup(played),
    map,
  };
}

/** What `apply` hands back; the state's type is read from it, as this package may not name it (hard rule 2). */
type Step = Extract<ReturnType<typeof apply>, { ok: true }>["value"];
type State = Step["state"];

function applied(state: State, side: Side, value: AnswerValue): Step {
  const decision = state.public.pending.find((d) => d.side === side)!;
  const next = apply(FIRST_DECK_RULESET, state, { decisionId: decision.id, side, value });
  if (!next.ok) throw new Error(`apply refused: ${next.error.code} ${next.error.message}`);
  return next.value;
}

/** `state` with `card` swapped into LIO's hand for its first card, wherever it was. */
function inLioHand(state: State, card: CardId): State {
  const out = state.private.lio.hand.find((id) => id !== card)!;
  const other = new Map([
    [card, out],
    [out, card],
  ]);
  const swap = (ids: readonly CardId[]) => ids.map((id) => other.get(id) ?? id);
  return {
    ...state,
    private: {
      lio: { ...state.private.lio, hand: swap(state.private.lio.hand) },
      sae: { ...state.private.sae, hand: swap(state.private.sae.hand) },
    },
    secret: { ...state.secret, deck: swap(state.secret.deck) },
  };
}

type Options = {
  seed?: string;
  /** LIO plays Embassy Bombings for its event in turn 1. */
  embassy?: true;
  /** What to change just before the answer that ends turn 3. */
  change?: (state: State) => State;
  /** The regions score their real points when Era 1 ends. */
  scoring?: true;
};

/**
 * The base game played with each side's first legal answer up to the answer that ends turn 3, then that answer: the
 * state and events as the event has started.
 */
function intoEra2({ seed = "september", embassy, change = (s) => s, scoring }: Options = {}): Step {
  const setup = setupFor(seed);
  if (scoring) setup.map!.scoring = scenarioSetup(SIX_REGION_MAP_SCENARIO).map!.scoring!;
  const made = createGame(FIRST_DECK_RULESET, setup, seed);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.message}`);
  let state = embassy ? inLioHand(made.value.state, EMBASSY) : made.value.state;
  let played = false;
  for (let answers = 0; answers < 2000 && state.public.status.kind === "active"; answers++) {
    const { side, kind } = state.public.pending[0]!;
    const legal = legalAnswers(FIRST_DECK_RULESET, state, side);
    // Embassy Bombings waits for LIO's first play, so it is neither a lead card nor spent for its points.
    const spare = legal.find((a) => !("card" in a && a.card === EMBASSY)) ?? legal[0]!;
    const own: boolean = embassy === true && !played && side === "lio" && kind === "playCardAs";
    const value: AnswerValue = own ? { kind: "playCardAs", card: EMBASSY, as: "event" } : spare;
    played ||= own;
    const next = applied(state, side, value);
    if (next.events.some((e) => e.kind === "eraEventStarted")) return applied(change(state), side, value);
    state = next.state;
  }
  throw new Error("the game ended before Era 2");
}

/** The score set to `score` (above 0 favours SAE, so LIO is behind), with the tech race at parity. */
const scoreAt =
  (score: number) =>
  (s: State): State => ({
    ...s,
    public: { ...s.public, score, techRace: { ...s.public.techRace!, marker: 0 } },
  });

const waiting = (state: State) => state.public.pending.map((d) => `${d.side} ${d.kind}`);
const BOTH_PICK = ["lio chooseCard", "sae chooseCard"];

type Turn = { side: Side; points: number; countries: string[] };

/** Every point of the event placed, each on the first country offered: who placed, with how many, and where it could. */
function placeAll(state: State): { turns: Turn[]; after: State; placed: Record<Side, number> } {
  const turns: Turn[] = [];
  const placed = { lio: 0, sae: 0 };
  let now = state;
  while (now.public.eraEvent !== undefined) {
    const decision = now.public.pending[0]!;
    if (decision.kind !== "placeInfluence") throw new Error(`the event asked for ${decision.kind}`);
    const { points, countries } = decision.options as { points: number; countries: string[] };
    const last = turns.at(-1);
    if (last?.side !== decision.side) turns.push({ side: decision.side, points, countries: [...countries] });
    else last.countries.push(...countries);
    const value = legalAnswers(FIRST_DECK_RULESET, now, decision.side)[0]!;
    placed[decision.side]++;
    now = applied(now, decision.side, value).state;
  }
  return { turns, after: now, placed };
}

/** The whole of a game on first legal answers: how often the event started, and whether it was ever a card. */
function wholeGame(setup: Setup): { started: number; asCard: boolean; turn: number } {
  const made = createGame(FIRST_DECK_RULESET, setup, "september");
  if (!made.ok) throw new Error(`createGame refused: ${made.error.message}`);
  let { state } = made.value;
  let started = 0;
  let asCard = false;
  for (let answers = 0; answers < 3000 && state.public.status.kind === "active"; answers++) {
    const { side } = state.public.pending[0]!;
    const next = applied(state, side, legalAnswers(FIRST_DECK_RULESET, state, side)[0]!);
    state = next.state;
    started += next.events.filter((e) => e.kind === "eraEventStarted").length;
    const { discard, removed, inPlay } = state.public;
    const zones = [state.private.lio.hand, state.private.sae.hand, state.secret.deck, discard, removed, inPlay];
    asCard ||= JSON.stringify(zones).includes(EVENT);
  }
  expect(state.public.status.kind).not.toBe("active");
  return { started, asCard, turn: state.public.turn };
}

const eventEvents = (events: readonly GameEvent[]) =>
  events.slice(events.findIndex((e) => e.kind === "eraEventStarted"));
const order = (turns: readonly Turn[]) => turns.map((t) => `${t.side} ${t.points}`);
const influence = (state: State, side: Side, country: string) =>
  state.public.influence!.find((i) => i.country === country)?.[side] ?? 0;

describe("e2-neu-002 September 11 2001", () => {
  it("happens at the start of turn 4, after both hands are filled, and before any lead card", () => {
    const { state, events } = intoEra2();
    const kinds = events.map((e) => e.kind);
    expect(state.public.turn).toBe(4);
    expect(eventEvents(events)[0]).toMatchObject({ kind: "eraEventStarted", era: "era-2", event: EVENT });
    expect(kinds.indexOf("eraStarted")).toBeLessThan(kinds.indexOf("eraEventStarted"));
    expect(kinds.lastIndexOf("cardDrawn")).toBeLessThan(kinds.indexOf("eraEventStarted"));
    expect([state.private.lio.hand.length, state.private.sae.hand.length]).toEqual([8, 8]);
    expect(state.public.pending.map((d) => d.kind)).toEqual(["placeInfluence"]);
    const done = placeAll(state).after;
    expect(waiting(done)).toEqual(BOTH_PICK);
    expect(done.public.inPlay).toEqual([]);
  });

  it.each<[string, Setup]>([
    ["the base game", setupFor("september")],
    ["1991 to 2027", setupFor("september", SCENARIO_2025_2027)],
    ["the test game with hands of 6 and 3 plays", { ...setupFor("september"), handSize: 6, playsPerTurn: 3 }],
  ])("happens once in %s, and is never in a hand, the draw pile, play or the discards", (_, setup) => {
    const game = wholeGame(setup);
    expect(game.turn).toBeGreaterThan(4);
    expect([game.started, game.asCard]).toEqual([1, false]);
  });

  it("never happens in a game without Era 2", () => {
    expect(wholeGame(setupFor("september", ERA_1_FREE_SCENARIO))).toMatchObject({ started: 0, turn: 3 });
  });

  it("never happens in a game that ends before turn 4", () => {
    const made = createGame(FIRST_DECK_RULESET, setupFor("september"), "september");
    if (!made.ok) throw new Error(made.error.message);
    const resigned = apply(FIRST_DECK_RULESET, made.value.state, { system: "resign", side: "lio" });
    if (!resigned.ok) throw new Error(resigned.error.message);
    expect(resigned.value.state.public).toMatchObject({ turn: 1, pending: [] });
    expect(resigned.value.events.map((e) => e.kind)).not.toContain("eraEventStarted");
  });

  it("never happens when Era 1's scoring ends the game at the end of turn 3", () => {
    // LIO holds every country and stands one point short of its end of the track.
    const lioAhead = (s: State) => ({
      ...s,
      public: {
        ...s.public,
        score: -19,
        influence: s.public.map!.countries.map(({ id }) => ({
          country: id,
          lio: 20,
          sae: s.public.influence!.find((i) => i.country === id)?.sae ?? 0,
        })),
      },
    });
    const { state, events } = intoEra2({ change: lioAhead, scoring: true });
    expect(state.public).toMatchObject({ turn: 3, pending: [], status: { kind: "over", winner: "lio" } });
    expect(events.map((e) => e.kind)).toContain("regionScored");
    expect(events.map((e) => e.kind)).not.toContain("eraEventStarted");
    expect(state.public.eraEvent).toBeUndefined();
  });

  it("drops Escalation by 1, and each side adds 1 influence in Afghanistan, naming no side as having done it", () => {
    const high = (s: State) => ({ ...s, public: { ...s.public, escalation: 4 } });
    const { events } = intoEra2({ change: high });
    const [, fall, lio, sae] = eventEvents(events);
    expect(fall).toMatchObject({ kind: "escalationChanged" });
    if (fall?.kind === "escalationChanged") expect(fall.to).toBe(fall.from - 1);
    expect(lio).toMatchObject({ kind: "influenceChanged", side: "lio", country: "afghanistan", change: 1 });
    expect(sae).toMatchObject({ kind: "influenceChanged", side: "sae", country: "afghanistan", change: 1 });
    for (const made of [lio, sae]) expect(made !== undefined && "by" in made).toBe(false);
  });

  it.each<[string, number, string[]]>([
    ["LIO behind", 3, ["lio 3", "sae 3"]],
    ["SAE behind", -3, ["sae 3", "lio 3"]],
    ["the score level, on turn 4 SAE", 0, ["sae 3", "lio 3"]],
  ])("with %s, the side behind on the score places first: %i", (_, score, expected) => {
    expect(order(placeAll(intoEra2({ change: scoreAt(score) }).state).turns)).toEqual(expected);
  });

  it("gives 4 points each once Embassy Bombings is lasting, and 3 without it", () => {
    const tagged = intoEra2({ embassy: true, change: scoreAt(0) }).state;
    expect(tagged.public.markers).toContain("Embassy Bombings");
    expect(order(placeAll(tagged).turns)).toEqual(["sae 4", "lio 4"]);
    expect(order(placeAll(intoEra2({ embassy: true, change: scoreAt(3) }).state).turns)).toEqual(["lio 4", "sae 4"]);
    expect(order(placeAll(intoEra2({ change: scoreAt(3) }).state).turns)).toEqual(["lio 3", "sae 3"]);
    expect(intoEra2({ change: scoreAt(3) }).state.public.markers).not.toContain("Embassy Bombings");
  });

  it("places points in Afghanistan, Pakistan, Iraq and Saudi Arabia only, and only places them", () => {
    const { state } = intoEra2({ change: scoreAt(0) });
    const { turns, after, placed } = placeAll(state);
    for (const turn of turns) {
      expect(turn.countries.filter((country) => !FOUR.includes(country))).toEqual([]);
    }
    expect(turns.map((t) => t.side)).toEqual(["sae", "lio"]);
    for (const side of SIDES) {
      // A point buys at most one influence: 2 to enter a country the rival controls.
      const gained = FOUR.reduce((n, c) => n + influence(after, side, c) - influence(state, side, c), 0);
      expect(gained, side).toBe(placed[side]);
      expect(gained, side).toBeGreaterThan(0);
    }
  });

  it("still comes before the lead cards under Quantum Computing, whose rival then picks first", () => {
    const holds = (s: State): State => {
      const marker = -s.public.map!.techRace!.steps.length;
      // Quantum Computing is the last step, so LIO holds Hypersonics too: its extra play counts as already offered.
      const techRace = { ...s.public.techRace!, marker, extraPlay: "lio" as const };
      return { ...s, public: { ...s.public, techRace } };
    };
    const { state } = intoEra2({ change: holds });
    expect(state.public.pending.map((d) => d.kind)).toEqual(["placeInfluence"]);
    expect(waiting(placeAll(state).after)).toEqual(["sae chooseCard"]);
  });

  it.each(SIDES)("shows nothing of either hand to the other side while %s places first", (first) => {
    const { state, events } = intoEra2({ change: scoreAt(first === "lio" ? 3 : -3) });
    let now = state;
    let told = events;
    let asked = 0;
    while (now.public.eraEvent !== undefined) {
      for (const viewer of ["lio", "sae", "spectator"] as const) {
        // What an earlier card showed this side stays known; the event itself adds nothing.
        const known = viewer === "spectator" ? [] : state.private[viewer].knowledge;
        const rivals = SIDES.filter((side) => side !== viewer)
          .flatMap((side) => now.private[side].hand)
          .filter((id) => !known.includes(id));
        expect(rivals.length, viewer).toBeGreaterThan(0);
        const view = viewFor(now, viewer);
        const shown = JSON.stringify([view, eventsFor(told, viewer)]);
        expect(
          rivals.filter((id) => shown.includes(`"${id}"`)),
          `${viewer}, answer ${asked}`,
        ).toEqual([]);
      }
      const { side } = now.public.pending[0]!;
      ({ state: now, events: told } = applied(now, side, legalAnswers(FIRST_DECK_RULESET, now, side)[0]!));
      asked++;
    }
    expect(asked).toBeGreaterThan(1);
  });
});
