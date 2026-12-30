// The tutorial match (#641): a local match on the first deck, set up by the lesson, with the tutorial runner
// following the learner's (LIO's) frames. A coach step's limits are kept here: an answer the step does not allow is
// refused before it reaches the host, so the game does not change. Everything else passes straight through.
import type { AnswerValue, Seed, Viewer } from "@terminal-dusk/engine";
import {
  neverStuck,
  okTutorial,
  skipTutorial,
  startTutorial,
  stepTutorial,
  tutorialConfig,
  type Frame,
  type HostError,
  type Lesson,
  type TutorialOutput,
  type TutorialPiece,
  type Unavailable,
} from "@terminal-dusk/host";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { createLocalMatch, type ArchiveWith, type CoachedAt, type LocalMatch } from "../transport/localMatch.ts";
import type { MatchTransport, SubmitResult } from "../transport/matchTransport.ts";

/**
 * What the coach shows now: its words, the fuller ones behind "Why?", the chapter's title, which box of how many it is,
 * whether it is a tip, the step's style, its limits, whether it is over, the piece of the screen the step explains, and
 * the step's name (#781).
 */
export type TutorialCoaching = {
  text: string | null;
  why: string | null;
  /** The words to show instead while the List is open, for a step that speaks of the drawn map; null for any other. */
  inList: { text: string; why: string | null } | null;
  chapter: string | null;
  box: { number: number; of: number } | null;
  tip: boolean;
  style: "coach" | "hint" | null;
  allows: (answer: AnswerValue) => boolean;
  /** Why the coach refuses an answer, in one short line, or null (#916). */
  unavailable: Unavailable;
  /** The coach leaves the learner no intervention to choose now, so passing one up costs no Credibility. */
  noIntervention: boolean;
  over: boolean;
  piece: TutorialPiece | null;
  /**
   * Names the newest step or tip to have shown words, "last" for the coaching's last words, and "over" once it has
   * ended without more: a panel folded at one step opens again when this changes. It stays between steps, and is ""
   * before the first.
   */
  step: string;
};

/** What the coach shows before the lesson's first frame. */
export const NO_COACHING: TutorialCoaching = {
  text: null,
  why: null,
  inList: null,
  chapter: null,
  box: null,
  tip: false,
  style: null,
  allows: () => true,
  unavailable: () => null,
  noIntervention: false,
  over: false,
  piece: null,
  step: "",
};

export type TutorialMatch = LocalMatch & {
  coaching(): TutorialCoaching;
  /** Ends the coaching for this game (#781): its limits lift and the match goes on as a normal game. */
  skip(): void;
  /** The learner's OK to the words of `step`: the next words waiting show, if any. Nothing once newer words show. */
  ok(step: string): void;
  /** Calls `listener` each time the coaching changes; the returned function stops it. */
  subscribeCoaching(listener: () => void): () => void;
};

/** The learner's side: the lesson is always played as LIO. */
const LEARNER = "lio";
const notInLesson: SubmitResult = { ok: false, error: { code: "notInLesson" } };

/** The step's name in `output` (TutorialCoaching.step); `last` when it shows no new words and goes on. */
function stepName({ runner, coaching, chapter, tip, coachingOver }: TutorialOutput, last: string): string {
  if (tip !== null) return `tip:${tip}`;
  if (coaching !== null) return chapter === null ? "last" : `${runner.chapter}:${runner.step}`;
  return coachingOver ? "over" : last;
}

export function createTutorialMatch(
  lesson: Lesson,
  seed: Seed,
  clock: () => number,
  archiveWith?: ArchiveWith,
): { ok: true; value: TutorialMatch } | { ok: false; error: HostError } {
  const coachedAt: CoachedAt = (side, answer) =>
    side === LEARNER && stepped !== null && answer.expectedSeq === stepped.seq && leftNoIntervention(answer.value);
  const made = createLocalMatch(
    firstDeckRuleset,
    tutorialConfig(lesson),
    seed,
    clock,
    archiveWith,
    undefined,
    coachedAt,
  );
  if (!made.ok) return made;
  const inner = made.value;
  let runner = startTutorial(lesson);
  let stepped: Frame | null = null;
  let coaching = NO_COACHING;
  const listeners = new Set<() => void>();

  /**
   * Whether the coach left the learner no intervention at this answer of turn 1 (27 Dec 2026 playtest, number 2), so
   * following it never costs a step of Credibility. A point already being placed was spent by an earlier answer, which
   * had its own say, so it is never a chance, even once the coaching is ended.
   */
  const leftNoIntervention = (value: AnswerValue): boolean => {
    if (stepped?.view.public.turn !== 1) return false;
    if (value.kind === "placeInfluence") return true;
    if (coaching.over) return false;
    const open = inner.legalAnswers(LEARNER).filter((a) => coaching.allows(a));
    if (value.kind === "chooseAction") return !open.some((a) => a.kind === "chooseAction" && a.action === "intervene");
    // Played for its event, a card gives up its points: a chance passed up when the coach allowed that card's.
    if (value.kind === "playCardAs" && value.as === "event")
      return !open.some((a) => a.kind === "playCardAs" && a.as === "points" && a.card === value.card);
    return true;
  };

  const show = (output: TutorialOutput): void => {
    runner = output.runner;
    coaching = {
      text: output.coaching,
      why: output.why,
      inList: output.inList,
      chapter: output.chapter?.title ?? null,
      box: output.box,
      tip: output.tip !== null,
      style: output.style,
      allows: output.allows,
      unavailable: output.unavailable,
      noIntervention: false,
      over: output.coachingOver,
      piece: output.piece,
      step: stepName(output, coaching.step),
    };
    const open = inner.legalAnswers(LEARNER).filter((a) => coaching.allows(a));
    coaching = { ...coaching, noIntervention: open.length > 0 && open.every(leftNoIntervention) };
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

  /** Shows `output`, its limits lifted where they would leave the learner no answer. */
  const showFree = (output: TutorialOutput): void =>
    show(output.style === "coach" ? neverStuck(output, inner.legalAnswers(LEARNER)) : output);

  // Subscribed before any screen, so the coaching has moved on before a screen sees the same frame.
  inner.transportFor(LEARNER).subscribe((frame) => {
    if (stepped !== null && frame.seq <= stepped.seq) return;
    stepped = frame;
    showFree(stepTutorial(runner, frame));
  });

  const transportFor = (viewer: Viewer): MatchTransport => {
    const transport = inner.transportFor(viewer);
    if (viewer !== LEARNER) return transport;
    return {
      ...transport,
      submit(s) {
        // Only an answer to the frame the coaching is on is checked; a stale one goes on to the host, which refuses it.
        if (s.expectedSeq === stepped?.seq && !coaching.allows(s.value)) return Promise.resolve(notInLesson);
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
      ok(step) {
        if (stepped !== null && !coaching.over && step === coaching.step) showFree(okTutorial(runner, stepped));
      },
      subscribeCoaching(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
  };
}
