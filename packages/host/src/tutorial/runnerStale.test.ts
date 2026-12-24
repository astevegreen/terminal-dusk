// A coach step clears once its action is taken (#1080): the "pick this card" line ends when the opening picks are
// revealed, not at the next play, so it no longer shows over the opening card's own choices.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import { playLesson } from "./../test/playLesson.ts";
import { eventsFirst, learnerFrames, type Picker } from "../test/tutorialGame.ts";
import { okTutorial, startTutorial, stepTutorial } from "./runner.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const game = playLesson(lesson);

describe("a pick step clears once the card is picked (#1080)", () => {
  it("the lead card's line does not show while the opening card's action is chosen", () => {
    const frames = game.asked.filter((a) => a.step === "lead-card/0");
    // Only the pick itself is asked while the pick line shows: the opening card's own choices come after it cleared.
    expect(frames.map((a) => a.decision)).toEqual(["chooseCard"]);
  });
});

describe("the opening's boxes clear once the learner has done what they ask", () => {
  /** The box showing at each frame up to turn 1's first pick, the learner pressing OK on the goal unless `ok` is false. */
  const boxes = (pick: Picker, ok = true) => {
    let runner = startTutorial(lesson);
    const shown: { box: string | null; asked: string | null; bids: (string | null)[]; placedBySae: boolean }[] = [];
    for (const frame of learnerFrames(pick, 200, lesson)) {
      let out = stepTutorial(runner, frame);
      if (ok && out.chapter?.id === "goal") out = okTutorial(out.runner, frame);
      runner = out.runner;
      shown.push({
        box: out.coaching === null ? null : out.chapter!.id,
        asked: frame.decision?.kind ?? null,
        bids: frame.events.flatMap((e) => (e.kind === "openingBid" ? [e.winner] : [])),
        placedBySae: frame.events.some((e) => e.kind === "influencePlaced" && e.side === "sae"),
      });
      if (frame.decision?.kind === "chooseCard") break;
    }
    return shown;
  };
  const first: Picker = (side, decision, answers) =>
    decision.kind === "openingOrder"
      ? answers.find((a) => a.kind === "openingOrder" && a.place === "first")!
      : eventsFirst(side, decision, answers);

  it("the bid's box goes when the bid is won, before the winner chooses its place", () => {
    const shown = boxes(eventsFirst);
    expect(shown.find((s) => s.asked === "bidContingency")!.box).toBe("bid");
    expect(shown.find((s) => s.asked === "openingOrder")!.box).toBeNull();
    const won = shown.findIndex((s) => s.bids.includes("lio"));
    expect(shown.slice(won).some((s) => s.box === "bid")).toBe(false);
    expect(shown.find((s) => s.asked === "placeInfluence")!.box).toBe("placing");
  });

  it("the bid's box stays after a tie, for the learner to bid again", () => {
    let bids = 0;
    const tiesOnce: Picker = (side, decision, answers) =>
      decision.kind === "bidContingency" && bids++ < 2 ? answers[0]! : eventsFirst(side, decision, answers);
    const shown = boxes(tiesOnce);
    const tie = shown.findIndex((s) => s.bids.includes(null));
    expect(shown[tie]).toMatchObject({ box: "bid", asked: "bidContingency" });
    expect(shown.find((s) => s.asked === "openingOrder")!.box).toBeNull();
  });

  it("the placing box goes when SAE places after the learner", () => {
    const shown = boxes(first);
    const theirs = shown.filter((s) => s.placedBySae);
    expect(shown.find((s) => s.asked === "placeInfluence")!.box).toBe("placing");
    expect(theirs.length).toBeGreaterThan(0);
    for (const s of theirs) expect(s.box).toBe(s.asked === "chooseCard" ? "lead-card" : null);
  });

  it("the placing and lead-card boxes come when SAE wins the bid and places first", () => {
    const saeWins: Picker = (side, decision, answers) => {
      if (decision.kind === "bidContingency") return (side === "sae" ? answers.at(-1) : answers[0])!;
      return first(side, decision, answers);
    };
    const shown = boxes(saeWins);
    expect(shown.some((s) => s.bids.includes("sae"))).toBe(true);
    expect(shown.some((s) => s.asked === "openingOrder")).toBe(false);
    expect(shown.find((s) => s.asked === "placeInfluence")!.box).toBe("placing");
    expect(shown.at(-1)).toMatchObject({ box: "lead-card", asked: "chooseCard" });
  });

  it("a learner who bids without answering the goal still gets the placing and lead-card boxes", () => {
    const shown = boxes(eventsFirst, false);
    expect(shown.find((s) => s.asked === "bidContingency")!.box).toBe("goal");
    expect(shown.find((s) => s.asked === "openingOrder")!.box).toBeNull();
    expect(shown.find((s) => s.asked === "placeInfluence")!.box).toBe("placing");
    expect(shown.at(-1)).toMatchObject({ box: "lead-card", asked: "chooseCard" });
  });
});
