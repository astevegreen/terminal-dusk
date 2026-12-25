// The eras' events beside the cards (#1106): how the ruleset takes them, what they are called, and that a scenario's
// era plays its event. The behaviour is proved with a test event; September 11 has its own file (eraEvents/).
import { readdirSync } from "node:fs";
import { apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { GameEvent, Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { EraEvent } from "../schema/eraEvent.ts";
import type { Scenario } from "../schema/scenario.ts";
import { ERA_EVENTS, namesById, withEraEvents } from "./eraEvents.ts";
import { cardName, FIRST_DECK_CARDS, FIRST_DECK_RULESET } from "./firstDeckRules.ts";
import { FIRST_DECK_SCENARIO } from "./firstDeckScenario.ts";
import { scenarioSetup } from "./scenario.ts";
import { SCENARIO_2025_2027 } from "./scenario2025To2027.ts";

const text = { name: "Test event", rules: "Says ran.", history: "An event for tests.", art: "art/test-event" };
const event: EraEvent = { id: "test-event", era: "late", effect: [{ op: "marker", label: "ran" }], text };
const cards = ["a", "b", "c", "d", "f", "g", "h", "i", "e"].map((id) => ({
  id,
  era: id === "e" ? "late" : "early",
  ops: 1,
  affiliation: "neutral" as const,
  effect: [],
}));
const ruleset: Ruleset = { id: "test", cards };
const scenario: Scenario = {
  id: "s1",
  name: "Test",
  turns: 2,
  playsPerTurn: 1,
  handSize: 2,
  firstEra: "early",
  eras: [{ era: "late", turn: 2, cards: ["e"], eraEvent: "test-event" }],
};

/** The ids of the event files in packages/content/eraEvents/. */
const eventFileIds = (): string[] =>
  readdirSync(new URL("../eraEvents/", import.meta.url))
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.slice(0, -".json".length));

describe("the eras' events", () => {
  it("every event file is in the game's list, and every event listed is in the ruleset and has its name", () => {
    expect(ERA_EVENTS.map((e) => e.id).toSorted()).toEqual(eventFileIds().toSorted());
    const { id, cards: deck } = FIRST_DECK_RULESET;
    expect(FIRST_DECK_RULESET).toEqual(withEraEvents({ id, cards: deck }, ERA_EVENTS));
    expect(ERA_EVENTS.map((e) => cardName(e.id))).toEqual(ERA_EVENTS.map((e) => e.text.name));
  });

  it("a game with no events has no list of them, so its ruleset is the one it was", () => {
    expect(withEraEvents(ruleset, [])).toBe(ruleset);
    expect(Object.hasOwn(ruleset, "eraEvents")).toBe(false);
  });

  it("the first deck has September 11 2001, which the base game and 1991 to 2027 open Era 2 with", () => {
    expect(ERA_EVENTS.map((e) => [e.id, e.era, e.text.name])).toEqual([["e2-neu-002", "era-2", "September 11 2001"]]);
    expect(FIRST_DECK_RULESET.cards.map((c) => c.id)).not.toContain("e2-neu-002");
    for (const played of [FIRST_DECK_SCENARIO, SCENARIO_2025_2027]) {
      const opens = (played.eras ?? []).filter((e) => e.eraEvent !== undefined);
      expect(opens.map((e) => [e.era, e.turn, e.eraEvent])).toEqual([["era-2", 4, "e2-neu-002"]]);
    }
  });

  it("the ruleset takes an event's rules without its text, and no card is added", () => {
    const { id, era, effect } = event;
    expect(withEraEvents(ruleset, [event])).toEqual({ ...ruleset, eraEvents: [{ id, era, effect }] });
  });

  it("an event has a name beside the cards' names, and an id nobody knows has none", () => {
    const names = namesById([...FIRST_DECK_CARDS, event]);
    const first = FIRST_DECK_CARDS[0]!;
    expect([names.get("test-event"), names.get(first.id), names.get("no-such-id")]).toEqual([
      "Test event",
      first.text.name,
      undefined,
    ]);
    expect(cardName("no-such-id")).toBe("no-such-id");
  });

  it("a scenario's event happens as its era starts, and the engine refuses the game without it in the ruleset", () => {
    const seed = "era-event";
    const setup = {
      ...scenarioSetup(scenario),
      seedHash: seedHash(seed),
      hands: { lio: [], sae: [] },
      deck: cards.filter((card) => card.era === "early").map((card) => card.id),
    };
    const rules = withEraEvents(ruleset, [event]);
    const made = createGame(rules, setup, seed);
    if (!made.ok) throw new Error(made.error.message);
    let { state } = made.value;
    const events: GameEvent[] = [];
    while (state.public.turn === 1) {
      const { id, side } = state.public.pending[0]!;
      const next = apply(rules, state, { decisionId: id, side, value: legalAnswers(rules, state, side)[0]! });
      if (!next.ok) throw new Error(next.error.message);
      state = next.value.state;
      events.push(...next.value.events);
    }
    const at = events.findIndex((e) => e.kind === "eraEventStarted");
    expect(events[at]).toMatchObject({ event: "test-event" });
    expect(events[at + 1]).toMatchObject({ kind: "marker", label: "ran" });
    expect(createGame(ruleset, setup, seed)).toMatchObject({ ok: false, error: { code: "invalidSetup" } });
  });
});
