// The tutorial's AI, with the lead card the lesson names for SAE (#1106) played in place of the AI's own pick.
import { rivalLeadAnswer, type Lesson } from "@terminal-dusk/host";
import type { MakeAi } from "../vsAi/aiOpponent.ts";

/**
 * `makeAi`, its lead card pick replaced by the lesson's. The AI is asked first all the same, so it draws the same
 * random numbers, and one that gives no answer still shows as that.
 */
export function withRivalScript(makeAi: MakeAi, lesson: Lesson): MakeAi {
  return (ruleset, side, seed, tier, style) => {
    const ai = makeAi(ruleset, side, seed, tier, style);
    return {
      async answer(view) {
        const value = await ai.answer(view);
        return value === null ? null : (rivalLeadAnswer(lesson, view) ?? value);
      },
      stop: () => ai.stop(),
    };
  };
}
