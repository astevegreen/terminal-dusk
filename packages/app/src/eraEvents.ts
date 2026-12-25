// The events that happen by themselves when an era starts (#1106), as the screen reads them: their words, by id.
// Display data only; the rules run them. The list is the game's own (content, by way of the host); a test may give its
// own through the context.
import type { CardId, EraId, GameEvent } from "@terminal-dusk/engine";
import { firstDeckEraEvents } from "@terminal-dusk/host/first-deck";
import { createContext } from "react";
import { eraClock } from "./displayText.ts";

export type EraEventCard = { id: CardId; era: EraId; name: string; text: string; history: string };

export const FIRST_DECK_ERA_EVENTS: readonly EraEventCard[] = firstDeckEraEvents;

export const EraEventsContext = createContext(FIRST_DECK_ERA_EVENTS);

/** The event `id` names among `known`, or undefined. */
export const eraEventOf = (known: readonly EraEventCard[], id: CardId | undefined): EraEventCard | undefined =>
  known.find((event) => event.id === id);

/** The event that `events` started, or undefined. */
export const eraEventStartedIn = (events: readonly GameEvent[]): CardId | undefined =>
  events.find((event): event is Extract<GameEvent, { kind: "eraEventStarted" }> => event.kind === "eraEventStarted")
    ?.event;

/** What stands in place of a side and points: "Happens when Era 2 starts". */
export const happensText = (era: EraId): string => `Happens when ${eraClock(era).short} starts`;
