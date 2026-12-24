// Test helper (#700, #701): plays a lesson's real first-deck tutorial game, the learner taking the first answer the
// coaching allows (a card for its points when it may), SAE as `sae` picks; what each frame showed.
import type { Lesson } from "@terminal-dusk/content";
import type { AnswerValue } from "@terminal-dusk/engine";
import { okTutorial, startTutorial, stepTutorial, type TutorialOutput } from "../tutorial/runner.ts";
import type { Frame } from "../types.ts";
import { eventsFirst, learnerFrames, type Picker } from "./tutorialGame.ts";

/** A short name for an answer, for comparing lists of them. */
export const named = (a: AnswerValue): string =>
  [
    a.kind,
    "card" in a ? a.card : "",
    "as" in a ? a.as : "",
    "action" in a ? a.action : "",
    "country" in a ? a.country : "",
    "event" in a ? a.event : "",
  ]
    .filter(Boolean)
    .join(" ");

/** What the learner could answer to one decision, and the step showing then (`chapter/step`). */
export type Showing = { step: string; decision: string; legal: string[]; allowed: string[] };

export type Played = {
  /** Each step's filled text, when it started showing. */
  lines: { step: string; text: string }[];
  asked: Showing[];
  /** Each tip, when it first showed, with the turn it was. */
  tips: { id: string; text: string; turn: number }[];
  /** The coaching's last words, or null when it ended without any. */
  last: string | null;
  over: boolean;
};

/**
 * Plays `lesson`. `seen` turns each real frame into the one the runner is given (by default, the frame itself), so a
 * test can show the learner a game state the scripted game does not reach. `seed` is the game's seed. With `oks`, the
 * learner presses OK until nothing more comes of it, before each answer.
 */
export function playLesson(
  lesson: Lesson,
  sae: Picker = eventsFirst,
  seen: (f: Frame) => Frame = (f) => f,
  seed?: string,
  oks = false,
): Played {
  let runner = startTutorial(lesson);
  let out: TutorialOutput | null = null;
  const played: Played = { lines: [], asked: [], tips: [], last: null, over: false };
  const pick: Picker = (side, decision, answers) => {
    if (side !== "lio") return sae(side, decision, answers);
    // The opening's bid (#1073) as eventsFirst bids, so the two sides never tie for ever, and its order (#1097) too.
    if (out === null || decision.kind === "bidContingency" || decision.kind === "openingOrder")
      return eventsFirst(side, decision, answers);
    const allowed = answers.filter(out.allows);
    if (out.style !== null && out.chapter !== null) {
      const step = `${out.chapter.id}/${out.runner.step}`;
      played.asked.push({ step, decision: decision.kind, legal: answers.map(named), allowed: allowed.map(named) });
    }
    return allowed.find((a) => a.kind === "playCardAs" && a.as === "points") ?? allowed[0] ?? answers[0]!;
  };
  const note = (next: TutorialOutput, frame: Frame): void => {
    const before = out;
    out = next;
    if (next.coaching === null || (before?.coaching === next.coaching && before.runner.step === next.runner.step))
      return;
    if (next.tip !== null) played.tips.push({ id: next.tip, text: next.coaching, turn: frame.view.public.turn });
    else if (next.chapter === null) played.last = next.coaching;
    else played.lines.push({ step: `${next.chapter.id}/${next.runner.step}`, text: next.coaching });
  };
  for (const real of learnerFrames(pick, 200, lesson, seed)) {
    const frame = seen(real);
    note(stepTutorial(runner, frame), frame);
    for (let said: string | null = null; oks && out!.coaching !== null && out!.coaching !== said;) {
      said = out!.coaching;
      note(okTutorial(out!.runner, frame), frame);
    }
    runner = out!.runner;
    if (out!.coachingOver) break;
  }
  played.over = (out as TutorialOutput | null)?.coachingOver ?? false;
  return played;
}
