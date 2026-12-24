// The tutorial as a game against the AI (#642): the lesson's tutorial match, played as LIO against the Easy AI
// through the same session as every game against the AI. The match is kept beside the session, so the screen can
// show the coaching and the answers the coach allows.
import type { Lesson, TutorialEdition } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { Timers } from "../online/timers.ts";
import { realTimers } from "../online/timers.ts";
import type { MakeAi } from "../vsAi/aiOpponent.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import type { VsAiSession } from "../vsAi/session.ts";
import { withCoachBeat } from "./coachBeat.ts";
import { withRivalScript } from "./rivalScript.ts";
import { createTutorialMatch } from "./tutorialMatch.ts";
import type { TutorialMatch } from "./tutorialMatch.ts";

export type TutorialSessionInputs = Readonly<{
  lesson: Lesson;
  edition: TutorialEdition;
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  makeAi: MakeAi;
  /**
   * How long the AI's reply waits while a step the learner cannot act on first shows (coachBeat.ts): the screen
   * gives COACH_BEAT_MS at Instant move speed and 0 at the others. No wait when left out.
   */
  coachBeatMs?: () => number;
  /** The beat's timers; real ones when left out. */
  timers?: Timers;
}>;

/** The session, and the tutorial match behind it (null when the match could not be made: the session says why). */
export type TutorialSession = { session: VsAiSession; match: TutorialMatch | null };

export function createTutorialSession(inputs: TutorialSessionInputs): TutorialSession {
  const { lesson, edition, clock, newSeed, newAiSeed } = inputs;
  let match: TutorialMatch | null = null;
  const makeAi = withCoachBeat(
    withRivalScript(inputs.makeAi, lesson),
    () => match,
    inputs.coachBeatMs ?? (() => 0),
    inputs.timers ?? realTimers,
  );
  const session = createVsAiSession({
    human: "lio",
    gameSeed: newSeed(),
    aiSeed: newAiSeed(),
    clock,
    // The tutorial's gentler Easy (#1090): it places by chance in play, so a learner is not out-massed.
    makeAi: (ruleset, side, seed, tier) => makeAi(ruleset, side, seed, tier, "tutorial"),
    tier: "easy",
    ruleset: firstDeckRuleset,
    label: firstDeckCardName,
    makeMatch: (seed, matchClock) => {
      const made = createTutorialMatch(lesson, edition, seed, matchClock);
      if (made.ok) match = made.value;
      return made;
    },
  });
  return { session, match };
}
