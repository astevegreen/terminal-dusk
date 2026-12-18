// The coach's beat (owner, 13 Dec 2026): at Instant move speed nothing plays between frames, so a step whose words show
// while the learner cannot act (the Intervene chapter's "Both sides see every draw", shown while the AI replies) would
// be gone as soon as the AI answered. The AI's reply waits a beat instead while such a step first shows. The learner
// has nothing to answer meanwhile, so no words are hidden from a fast player: the game itself waits.
// At the other speeds the move player plays the AI's move over its beats, which holds the step on screen already.
import type { MoveSpeed } from "../game/movePlayer/moveSpeed.ts";
import type { Timers } from "../online/timers.ts";
import type { MakeAi } from "../vsAi/aiOpponent.ts";
import type { TutorialMatch } from "./tutorialMatch.ts";

/** How long the AI waits while a step the learner cannot act on first shows, at Instant. */
export const COACH_BEAT_MS = 2_000;

/** The beat at `speed`: COACH_BEAT_MS at Instant, where nothing plays between frames; none at the others. */
export const coachBeatFor = (speed: MoveSpeed): number => (speed === "instant" ? COACH_BEAT_MS : 0);

/** The learner's side: the lesson is always played as LIO. */
const LEARNER = "lio";

/**
 * `makeAi`, with each AI's reply held `beatMs()` (no hold when 0) while the coaching shows a step's words that were
 * not showing when the AI was last asked, and the learner has no answer to give. `match` is read at each reply.
 */
export function withCoachBeat(
  makeAi: MakeAi,
  match: () => TutorialMatch | null,
  beatMs: () => number,
  timers: Timers,
): MakeAi {
  return (ruleset, side, seed, tier, style) => {
    const ai = makeAi(ruleset, side, seed, tier, style);
    let stopped = false;
    // The step showing when the AI was last asked: a step it has already been asked under has had its beat.
    let lastStep: string | null = null;
    let waiting: { handle: unknown; end: () => void } | null = null;

    /** Whether this reply waits: new words show and the learner cannot act. */
    const holds = (): boolean => {
      const current = match();
      if (current === null) return false;
      const coaching = current.coaching();
      const fresh = coaching.step !== lastStep;
      lastStep = coaching.step;
      return fresh && coaching.text !== null && !coaching.over && current.legalAnswers(LEARNER).length === 0;
    };

    const beat = (ms: number): Promise<void> =>
      new Promise<void>((resolve) => {
        const end = (): void => {
          waiting = null;
          resolve();
        };
        waiting = { handle: timers.setTimer(end, ms), end };
      });

    return {
      async answer(view) {
        // The learner's frame for the same move reaches the coach in the same turn of the event loop; this lets it.
        await Promise.resolve();
        const ms = beatMs();
        if (!stopped && holds() && ms > 0) await beat(ms);
        if (stopped) return null;
        return ai.answer(view);
      },
      stop() {
        stopped = true;
        if (waiting !== null) {
          timers.clearTimer(waiting.handle);
          waiting.end();
        }
        ai.stop();
      },
    };
  };
}
