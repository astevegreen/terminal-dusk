// The eras' events beside the cards (#1106): how the ruleset takes them, what they are called, and that a scenario's
// era plays its event. No game has one yet, so the behaviour is proved with a test event.
import { createGame, seedHash } from "@terminal-dusk/engine";
import type { Ruleset } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { EraEvent } from "../schema/eraEvent.ts";
import type { Scenario } from "../schema/scenario.ts";
import { ERA_EVENTS, namesById, withEraEvents } from "./eraEvents.ts";
import { cardName, FIRST_DECK_CARDS, FIRST_DECK_RULESET } from "./firstDeckRules.ts";
import { scenarioSetup } from "./scenario.ts";

const text = { name: "Test event", rules: "Says ran.", history: "An event for tests.", art: "art/test-event" };
const event: EraEvent = { id: "test-event", era: "late", effect: [{ op: "marker", label: "ran" }], text };
const cards = ["a", "b", "c", "d", "e"].map((id) => ({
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

describe("the eras' events", () => {
  it("no game has one yet, and the first deck's ruleset then has no list of them, so it is the one it was", () => {
    expect(ERA_EVENTS).toEqual([]);
    expect(withEraEvents(FIRST_DECK_RULESET, [])).toBe(FIRST_DECK_RULESET);
    expect(Object.hasOwn(FIRST_DECK_RULESET, "eraEvents")).toBe(false);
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

  it("a scenario that names an event makes a game the engine takes, and refuses without the event in its ruleset", () => {
    const seed = "era-event";
    const setup = {
      ...scenarioSetup(scenario),
      seedHash: seedHash(seed),
      hands: { lio: [], sae: [] },
      deck: ["a", "b", "c", "d"],
    };
    expect(createGame(withEraEvents(ruleset, [event]), setup, seed).ok).toBe(true);
    expect(createGame(ruleset, setup, seed)).toMatchObject({ ok: false, error: { code: "invalidSetup" } });
  });
});
