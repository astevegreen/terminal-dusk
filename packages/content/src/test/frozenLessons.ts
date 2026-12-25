// The two tutorial lessons of the frozen deck's day (frozenDeck.ts), for a test that plays a lesson's game: their decks
// name cards the frozen deck holds, whatever cards the shipped lessons and deck come to hold. They are not parsed here,
// since the lesson schema checks names against the shipped deck; frozenLessons.test.ts checks them against the frozen
// one. Change the JSON only when the lesson schema does, never for a card.
import type { Lesson } from "../../schema/tutorial.ts";
import lessons from "./frozenLessons.json" with { type: "json" };

export const FROZEN_LESSONS = lessons as unknown as readonly Lesson[];
