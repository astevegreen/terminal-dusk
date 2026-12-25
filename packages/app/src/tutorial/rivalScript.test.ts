// SAE's lead card in the tutorial is the lesson's, whatever the AI picks (#1106).
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import type { MakeAi } from "../vsAi/aiOpponent.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { playUntil } from "./test/playTutorial.ts";
import { createTutorialSession, type TutorialSession } from "./tutorialSession.ts";

const real = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
const start = (makeAi: MakeAi) =>
  createTutorialSession({
    lesson: real,
    edition: "free",
    clock: () => 1_700_000_000_000,
    newSeed: () => "tutorial-lead-seed",
    newAiSeed: () => 5,
    makeAi,
  });

/** The stand-in Easy AI, its pick of a lead card replaced by `lead`. */
const picking =
  (lead: "e1-sae-001" | null): MakeAi =>
  (...args) => {
    const ai = standInAi().makeAi(...args);
    return {
      stop: () => ai.stop(),
      async answer(view) {
        const value = await ai.answer(view);
        if (value?.kind !== "chooseCard") return value;
        return lead === null ? null : { kind: "chooseCard", card: lead };
      },
    };
  };

/** The card SAE led on turn 1, from the match's moves, once it has led one. */
const lead = ({ match }: TutorialSession): string | undefined =>
  match!
    .moves()
    .flatMap((m) => ("value" in m && m.side === "sae" && m.value.kind === "chooseCard" ? [m.value.card] : []))[0];

describe("SAE's lead card in the tutorial (#1106)", () => {
  it("is the lesson's, though the AI picks another card", async () => {
    const started = start(picking("e1-sae-001"));
    await playUntil(started, (s) => lead(s) !== undefined);
    expect(lead(started)).toBe("e1-sae-002");
    started.session.stop();
  });

  it("is not made up for an AI that gives no answer", async () => {
    const started = start(picking(null));
    await playUntil(started, (s) => s.session.getSnapshot().aiRefusal !== null);
    expect(lead(started)).toBeUndefined();
    started.session.stop();
  });
});
