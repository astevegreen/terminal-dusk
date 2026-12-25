// The two tutorial lessons of the frozen deck's day (frozenDeck.ts), for a test that plays a lesson's game: their decks
// name cards the frozen deck holds, whatever cards the shipped lessons come to name.
import { lessonSchema } from "../../schema/tutorial.ts";
import lessons from "./frozenLessons.json" with { type: "json" };

export const FROZEN_LESSONS = lessons.map((lesson) => lessonSchema.parse(lesson));
