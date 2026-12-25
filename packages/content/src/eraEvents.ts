// The eras' events (docs/architecture.md, "Era events"): what happens by itself when an era starts, one JSON file each in
// eraEvents/. None is in a game yet. They are kept apart from the cards, so a card list or a card count never holds one.
import type { CardId, EraEventDef, Ruleset } from "@terminal-dusk/engine";
import type { EraEvent } from "../schema/eraEvent.ts";

/** Every era's event in the game's content, each parsed with its schema. */
export const ERA_EVENTS: readonly EraEvent[] = [];

/** The engine's view of an era's event: its rules only. The text stays in content. */
export const eraEventDef = ({ id, era, effect }: EraEvent): EraEventDef => ({ id, era, effect });

/** `ruleset` with `events`. With none it is left as it is: an empty list would change its id (rulesetIdOf). */
export const withEraEvents = (ruleset: Ruleset, events: readonly EraEvent[]): Ruleset =>
  events.length === 0 ? ruleset : { ...ruleset, eraEvents: events.map(eraEventDef) };

/** The names shown for `named`, by id: cards and era events alike, since a rule change names either as its source. */
export const namesById = (named: readonly { id: CardId; text: { name: string } }[]): ReadonlyMap<CardId, string> =>
  new Map(named.map(({ id, text }) => [id, text.name]));
