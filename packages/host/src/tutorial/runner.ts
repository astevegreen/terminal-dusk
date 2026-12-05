// The tutorial runner (#639): follows a lesson's chapters from the learner's frames, never GameState (hard rule 2).
// Pure: the same runner and frame always give the same output, and neither input is changed.
import type { Lesson, TutorialPiece } from "@terminal-dusk/content";
import type { AnswerValue, Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "../firstDeck.ts";
import type { Frame } from "../types.ts";
import { fillLine, fillText, type Filled } from "./fill.ts";
import type { Unavailable } from "../unavailable.ts";
import { askLine } from "./ask.ts";
import { allowed, triggerMatches, type Step } from "./matching.ts";

/**
 * Where the learner is in the lesson, as plain JSON: the chapter and step indexes, whether that step is showing,
 * and whether the coaching has ended. `ruleset` holds the card data a line's slots need; `filled` is the showing
 * step's variant and text, filled once when it started showing and kept for the rest of the step (#699).
 */
export type TutorialRunner = {
  lesson: Lesson;
  ruleset: Ruleset;
  chapter: number;
  step: number;
  active: boolean;
  filled: Filled | null;
  /**
   * The aside showing, filled once from the frame of its event, and the last chapter a step had shown in then. It
   * stays until the first step of a later chapter shows (owner, 27 Nov 2026, in chat), a newer aside replaces it, and
   * it goes when the coaching ends (Decision (architect), #701).
   */
  aside: { text: string; chapter: number } | null;
  coachingOver: boolean;
};

export type TutorialOutput = {
  runner: TutorialRunner;
  /** What the coach says in this frame, its slots filled from the live game, or null. */
  coaching: string | null;
  /**
   * A lesson aside, shown from the frame of its event (before the chapter it names) until the first step of a later
   * chapter shows: its filled text, or null. It never limits answers and does not move the chapter steps on.
   */
  aside: string | null;
  /** The chapter being taught, or null once the coaching is over. */
  chapter: { id: string; title: string } | null;
  /** The showing step's style, or null when nothing shows. */
  style: Step["style"] | null;
  /** The piece of the screen the showing step explains (#781), or null: nothing shows, or it is about no one piece. */
  piece: TutorialPiece | null;
  /** Whether the learner may send `answer` to this frame's decision. */
  allows: (answer: AnswerValue) => boolean;
  /** Why the learner may not send `answer` (#916): what the coach asks for instead, or null when it is allowed. */
  unavailable: Unavailable;
  /** True once the coaching has ended (its last step, a Skip or the game's end); the match goes on without it. */
  coachingOver: boolean;
};

/** The tutorial always plays the first deck, so its ruleset is the default; a frame from another ruleset throws. */
export function startTutorial(lesson: Lesson, ruleset: Ruleset = firstDeckRuleset): TutorialRunner {
  return { lesson, ruleset, chapter: 0, step: 0, active: false, filled: null, aside: null, coachingOver: false };
}

/** The step after the current one, through the chapters; coachingOver after the last. */
function advance(r: TutorialRunner): TutorialRunner {
  const steps = r.lesson.chapters[r.chapter]!.steps;
  if (r.step + 1 < steps.length) return { ...r, step: r.step + 1, active: false, filled: null };
  if (r.chapter + 1 < r.lesson.chapters.length) {
    return { ...r, chapter: r.chapter + 1, step: 0, active: false, filled: null };
  }
  return { ...r, active: false, filled: null, coachingOver: true };
}

/** `r` with its showing step ended when the step's `until` is in `frame`, or, with no `until`, after one frame. */
function endShowing(r: TutorialRunner, frame: Frame): TutorialRunner {
  if (!r.active) return r;
  const until = r.lesson.chapters[r.chapter]!.steps[r.step]!.until;
  return until === undefined || triggerMatches(until, frame) ? advance(r) : r;
}

/**
 * "Never stuck" for a whole chapter (#910; Decision (architect), #910): the game can make a step's `until` or the
 * next step's `when` impossible (Escalation closing every country the learner could intervene in, say), and the
 * coach would wait for the rest of the game. So when the step in `r` neither ended in this frame (`r` is still
 * `before`) nor starts in it, and the next chapter's first step's `when` is in `frame`, the lesson moves on to that
 * chapter, whose first step then shows in the same frame. Only one chapter on, and not on the final frame (final
 * keeps #701's rule: a step still showing there shows nothing more).
 */
function skipStuck(before: TutorialRunner, r: TutorialRunner, frame: Frame): TutorialRunner {
  if (r !== before) return r;
  const step = r.lesson.chapters[r.chapter]!.steps[r.step]!;
  if (!r.active && triggerMatches(step.when, frame)) return r;
  const next = r.lesson.chapters[r.chapter + 1];
  if (next === undefined || !triggerMatches(next.steps[0]!.when, frame)) return r;
  return { ...r, chapter: r.chapter + 1, step: 0, active: false, filled: null };
}

const over = (r: TutorialRunner): TutorialOutput => ({
  runner: r.coachingOver ? r : { ...r, active: false, filled: null, aside: null, coachingOver: true },
  coaching: null,
  aside: null,
  chapter: null,
  style: null,
  piece: null,
  allows: () => true,
  unavailable: () => null,
  coachingOver: true,
});

/** Ends the coaching for this game at the learner's Skip (#781): no words and no limits, as after the last step. */
export const skipTutorial = (runner: TutorialRunner): TutorialOutput => over(runner);

/**
 * The game's final frame. A free game ends at Era 1's scoring, so the scoring step's event arrives on the "over"
 * frame; the owner chose to show it there ("Show it at game end", #701). As in any frame, a showing step ends when
 * its `until` is in it; then the next step shows when its `when` is in it. The coaching ends in the same frame, so
 * the line never limits an answer.
 */
function final(runner: TutorialRunner, frame: Frame): TutorialOutput {
  const r = endShowing(runner, frame);
  const ended = over(r);
  if (r.coachingOver || r.active) return ended;
  const chapter = r.lesson.chapters[r.chapter]!;
  const step = chapter.steps[r.step]!;
  if (!triggerMatches(step.when, frame)) return ended;
  return {
    ...ended,
    coaching: fillLine(step, frame, r.ruleset).text,
    chapter: { id: chapter.id, title: chapter.title },
    style: step.style,
    piece: step.piece ?? null,
  };
}

/** The last chapter a step has shown in: the current one once its first step has shown, else the one before. */
const shownChapter = (r: TutorialRunner): number => (r.active || r.step > 0 ? r.chapter : r.chapter - 1);

/**
 * `r` with its aside brought up to `frame`: cleared once a later chapter's first step shows, then replaced by the
 * first aside whose event is in `frame` while its named chapter has not started, filled.
 */
function withAside(r: TutorialRunner, frame: Frame): TutorialRunner {
  let aside = r.aside !== null && shownChapter(r) > r.aside.chapter ? null : r.aside;
  const ids = r.lesson.chapters.map((c) => c.id);
  const fired = (r.lesson.asides ?? []).find((a) => r.chapter < ids.indexOf(a.before) && triggerMatches(a.when, frame));
  if (fired !== undefined) aside = { text: fillText(fired.say, frame, r.ruleset), chapter: shownChapter(r) };
  return aside === r.aside ? r : { ...r, aside };
}

/**
 * Moves the lesson on by one frame. A showing step ends when its `until` is in a later frame, or, with no `until`,
 * after the one frame it showed in. Then, in the same frame, the next step shows when its `when` is in it.
 */
export function stepTutorial(runner: TutorialRunner, frame: Frame): TutorialOutput {
  let r = runner;
  if (r.coachingOver) return over(r);
  if (frame.view.public.status.kind !== "active") return final(r, frame);
  r = skipStuck(runner, endShowing(r, frame), frame);
  if (r.coachingOver) return over(r);
  const chapter = r.lesson.chapters[r.chapter]!;
  const step = chapter.steps[r.step]!;
  if (!r.active && triggerMatches(step.when, frame)) {
    r = { ...r, active: true, filled: fillLine(step, frame, r.ruleset) };
  }
  r = withAside(r, frame);
  const showing = r.active ? step : null;
  const allow = showing?.style === "coach" ? (r.filled?.allow ?? showing.allow) : undefined;
  const decision = frame.decision;
  return {
    runner: r,
    coaching: r.active ? (r.filled?.text ?? null) : null,
    aside: r.aside?.text ?? null,
    chapter: { id: chapter.id, title: chapter.title },
    style: showing?.style ?? null,
    piece: showing?.piece ?? null,
    allows: (answer) => allow === undefined || allowed(allow, answer, decision, frame),
    unavailable: (answer) =>
      allow === undefined || decision === null || allowed(allow, answer, decision, frame)
        ? null
        : askLine(allow, answer, decision, frame),
    coachingOver: false,
  };
}
