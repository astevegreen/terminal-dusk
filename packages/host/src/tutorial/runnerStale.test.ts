// A coach step clears once its action is taken (#1080): the "pick this card" line ends when the opening picks are
// revealed, not at the next play, so it no longer shows over the opening card's own choices.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import { playLesson } from "./../test/playLesson.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const game = playLesson(lesson);

describe("a pick step clears once the card is picked (#1080)", () => {
  it("the lead card's line does not show while the opening card's action is chosen", () => {
    const frames = game.asked.filter((a) => a.step === "lead-card/0");
    // Only the pick itself is asked while the pick line shows: the opening card's own choices come after it cleared.
    expect(frames.map((a) => a.decision)).toEqual(["chooseCard"]);
  });
});
