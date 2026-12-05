// The tutorial match (#641): a local match on the first deck, set up by the lesson, with the tutorial runner
// following the learner's (LIO's) frames. A coach step's limits are kept here: an answer the step does not allow is
// refused before it reaches the host, so the game does not change. Everything else passes straight through.
import type { AnswerValue, Seed, Viewer } from "@terminal-dusk/engine";
import {
  neverStuck,
  skipTutorial,
  startTutorial,
  stepTutorial,
  tutorialConfig,
  type HostError,
  type Lesson,
  type TutorialEdition,
  type TutorialOutput,
  type TutorialPiece,
  type Unavailable,
} from "@terminal-dusk/host";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { createLocalMatch, type ArchiveWith, type LocalMatch } from "../transport/localMatch.ts";
import type { MatchTransport, SubmitResult } from "../transport/matchTransport.ts";

/**
 * What the coach shows now: its words, the chapter's title, the step's style, its limits, whether it is over, the
 * piece of the screen the step explains, and the step's name (#781).
 */
export type TutorialCoaching = {
  text: string | null;
  chapter: string | null;
  style: "coach" | "hint" | null;
  allows: (answer: AnswerValue) => boolean;
  /** Why the coach refuses an answer, in one short line, or null (#916). */
  unavailable: Unavailable;
  over: boolean;
  piece: TutorialPiece | null;
  /**
   * Names the newest step to have shown words, and "over" once the coaching has ended without more: a panel folded
   * at one step opens again when this changes. It stays between steps, and is "" before the first.
   */
  step: string;
  /** The lesson's aside showing now, or null (#832); the runner decides how long it stays. */
  aside: string | null;
};

/** What the coach shows before the lesson's first frame. */
export const NO_COACHING: TutorialCoaching = {
  text: null,
  chapter: null,
  style: null,
  allows: () => true,
  unavailable: () => null,
  over: false,
  piece: null,
  step: "",
  aside: null,
};

export type TutorialMatch = LocalMatch & {
  coaching(): TutorialCoaching;
  /** Ends the coaching for this game (#781): its limits lift and the match goes on as a normal game. */
  skip(): void;
  /** Calls `listener` each time the coaching changes; the returned function stops it. */
  subscribeCoaching(listener: () => void): () => void;
};

/** The learner's side: the lesson is always played as LIO. */
const LEARNER = "lio";
const notInLesson: SubmitResult = { ok: false, error: { code: "notInLesson" } };

/** The step's name in `output` (TutorialCoaching.step); `last` when it shows no new words and goes on. */
function stepName({ runner, coaching, coachingOver }: TutorialOutput, last: string): string {
  if (coaching !== null) return `${runner.chapter}:${runner.step}`;
  return coachingOver ? "over" : last;
}

export function createTutorialMatch(
  lesson: Lesson,
  edition: TutorialEdition,
  seed: Seed,
  clock: () => number,
  archiveWith?: ArchiveWith,
): { ok: true; value: TutorialMatch } | { ok: false; error: HostError } {
  const made = createLocalMatch(firstDeckRuleset, tutorialConfig(lesson, edition), seed, clock, archiveWith);
  if (!made.ok) return made;
  const inner = made.value;
  let runner = startTutorial(lesson);
  let steppedSeq = -1;
  let coaching = NO_COACHING;
  const listeners = new Set<() => void>();

  const show = (output: TutorialOutput): void => {
    runner = output.runner;
    coaching = {
      text: output.coaching,
      chapter: output.chapter?.title ?? null,
      style: output.style,
      allows: output.allows,
      unavailable: output.unavailable,
      over: output.coachingOver,
      piece: output.piece,
      step: stepName(output, coaching.step),
      aside: output.aside,
    };
    // Those listening now: one that subscribes while being told is not told twice.
    const told = Array.from(listeners);
    for (const listener of told) {
      try {
        listener();
      } catch {
        // A listener's own failure; the coaching and the other listeners carry on.
      }
    }
  };

  // Subscribed before any screen, so the coaching has moved on before a screen sees the same frame.
  inner.transportFor(LEARNER).subscribe((frame) => {
    if (frame.seq <= steppedSeq) return;
    steppedSeq = frame.seq;
    const output = stepTutorial(runner, frame);
    show(output.style === "coach" ? neverStuck(output, inner.legalAnswers(LEARNER)) : output);
  });

  const transportFor = (viewer: Viewer): MatchTransport => {
    const transport = inner.transportFor(viewer);
    if (viewer !== LEARNER) return transport;
    return {
      ...transport,
      submit(s) {
        // Only an answer to the frame the coaching is on is checked; a stale one goes on to the host, which refuses it.
        if (s.expectedSeq === steppedSeq && !coaching.allows(s.value)) return Promise.resolve(notInLesson);
        return transport.submit(s);
      },
    };
  };

  return {
    ok: true,
    value: {
      ...inner,
      transportFor,
      coaching: () => coaching,
      skip: () => show(skipTutorial(runner)),
      subscribeCoaching(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
  };
}
