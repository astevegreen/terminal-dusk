import { TUTORIAL_LESSONS } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset, sixRegionMapConfig } from "../firstDeck.ts";
import { hostCreate } from "../hostCreate.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import { pastOpening } from "../test/tutorialGame.ts";
import { tutorialConfig } from "./config.ts";

const lesson = TUTORIAL_LESSONS[0]!;

describe("tutorialConfig (#640)", () => {
  it("is the base game on the six-region map, for everybody, with the lesson's first cards on top of the draw pile", () => {
    const { setup } = tutorialConfig(lesson);
    const { deckTop, ...rest } = setup;
    expect(rest).toEqual(sixRegionMapConfig().setup);
    // Past Era 1's 3 turns, whoever plays (owner, 27 Dec 2026).
    expect(setup.turns).toBeGreaterThan(3);
    expect(deckTop).toEqual(lesson.deckTop);
  });

  it("deals the learner the lesson's first cards at turn 1, after the opening, whatever the seed", () => {
    for (const seed of ["a", "b"]) {
      const r = hostCreate(firstDeckRuleset, tutorialConfig(lesson), seed, 0);
      if (!r.ok) throw new Error(`hostCreate failed: ${r.error.code}`);
      // The opening before turn 1 (#1073) deals nothing: the hands fill at turn 1's refill.
      expect(r.value.secret.state.private.lio.hand).toEqual([]);
      const { state } = pastOpening(r.value).secret;
      const dealt = [...state.private.lio.hand, ...state.private.sae.hand];
      expect(dealt.toSorted()).toEqual(lesson.deckTop.toSorted());
    }
  });

  it("deals SAE the card a lesson has it lead (#1106)", () => {
    const scripted = TUTORIAL_LESSONS.filter((l) => l.rivalLead !== undefined);
    expect(scripted.map((l) => l.id)).toContain("first-game");
    for (const each of scripted) {
      const r = hostCreate(firstDeckRuleset, tutorialConfig(each), "a", 0);
      if (!r.ok) throw new Error(`hostCreate failed: ${r.error.code}`);
      expect(pastOpening(r.value).secret.state.private.sae.hand).toContain(each.rivalLead);
    }
  });

  it("shares nothing with the lesson and leaves it unchanged", () => {
    const frozen = deepFreeze(JSON.parse(JSON.stringify(lesson)) as typeof lesson);
    const config = tutorialConfig(frozen);
    expect(config.setup.deckTop).not.toBe(frozen.deckTop);
    expect(config.matchId).toBe(`tutorial-${lesson.id}`);
  });
});
