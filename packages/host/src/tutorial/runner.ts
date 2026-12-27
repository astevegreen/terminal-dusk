// The tutorial runner (#639): follows a lesson's chapters, then its tips (tips.ts), from the learner's frames, never
// GameState (hard rule 2). Pure: the same runner and frame always give the same output, and neither input is changed.
import type { Lesson, TutorialPiece } from "@terminal-dusk/content";
import type { AnswerValue, Ruleset } from "@terminal-dusk/engine";
import { firstDeckRuleset } from "../firstDeck.ts";
import type { Frame } from "../types.ts";
import { fillLine, fillText, type Filled } from "./fill.ts";
import type { Unavailable } from "../unavailable.ts";
import { askLine } from "./ask.ts";
import { inReach } from "./liveBoard.ts";
import { allowed, triggerMatches, type Step } from "./matching.ts";
import { noTips, okTip, stepTips, type Tips } from "./tips.ts";

/**
 * Where the learner is in the lesson, as plain JSON: the chapter and step indexes, whether that step is showing,
 * and whether the coaching has ended. `ruleset` holds the card data a line's slots need; `filled` is the showing
 * step's variant, words and piece, filled when it started showing and kept for the rest of the step (#699), or filled
 * again as the game moves for a `live` step. Past the last chapter `chapter` is the number of chapters; `tips` is
 * null until the lesson's `after` begins.
 */
export type TutorialRunner = {
  lesson: Lesson;
  ruleset: Ruleset;
  chapter: number;
  step: number;
  active: boolean;
  filled: (Filled & { piece: TutorialPiece | null }) | null;
  tips: Tips | null;
  coachingOver: boolean;
};

export type TutorialOutput = {
  runner: TutorialRunner;
  /** What the coach says in this frame, its slots filled from the live game, or null. */
  coaching: string | null;
  /** The fuller words behind "Why?", filled the same way, or null when there are none. */
  why: string | null;
  /** Both again for a player who has the List open instead of the drawn map, or null when the words fit both. */
  inList: { text: string; why: string | null } | null;
  /** The chapter being taught, or null among the tips and once the coaching is over. */
  chapter: { id: string; title: string } | null;
  /** Which of the lesson's boxes shows ("3 of 9"), or null when none does. */
  box: { number: number; of: number } | null;
  /** The id of the tip showing, or null. */
  tip: string | null;
  /** The showing step's style ("hint" for a tip), or null when nothing shows. */
  style: Step["style"] | null;
  /** The piece of the screen the words explain (#781), or null: nothing shows, or they are about no one piece. */
  piece: TutorialPiece | null;
  /** Whether the learner may send `answer` to this frame's decision. */
  allows: (answer: AnswerValue) => boolean;
  /** Why the learner may not send `answer` (#916): what the coach asks for instead, or null when it is allowed. */
  unavailable: Unavailable;
  /** True once the coaching has ended (its last words, an End coaching or the game's end); the match goes on. */
  coachingOver: boolean;
};

/** The tutorial always plays the first deck, so its ruleset is the default; a frame from another ruleset throws. */
export function startTutorial(lesson: Lesson, ruleset: Ruleset = firstDeckRuleset): TutorialRunner {
  return { lesson, ruleset, chapter: 0, step: 0, active: false, filled: null, tips: null, coachingOver: false };
}

const chapterOf = (r: TutorialRunner) => r.lesson.chapters[r.chapter];
const stepOf = (r: TutorialRunner): Step | undefined => chapterOf(r)?.steps[r.step];

/** The step after the current one, through the chapters; after the last, the wait for the tips, or coachingOver. */
function advance(r: TutorialRunner): TutorialRunner {
  const idle = { ...r, active: false, filled: null };
  if (r.step + 1 < chapterOf(r)!.steps.length) return { ...idle, step: r.step + 1 };
  const next = { ...idle, chapter: r.chapter + 1, step: 0 };
  return next.chapter < r.lesson.chapters.length || r.lesson.after !== undefined
    ? next
    : { ...idle, coachingOver: true };
}

/** `r` with its showing step ended when the step's `until` is in `frame`, or, with no `until`, after one frame. */
function endShowing(r: TutorialRunner, frame: Frame): TutorialRunner {
  if (!r.active) return r;
  const until = stepOf(r)!.until;
  return until === undefined || triggerMatches(until, frame) ? advance(r) : r;
}

/**
 * "Never stuck" for a whole chapter (#910; Decision (architect), #910): the game can make a step's `until` or the
 * next step's `when` impossible, and the coach would wait for the rest of the game. So when the step in `r` does not
 * start in this frame, and the next chapter's first step's `when` is in it, the lesson moves on to that chapter, whose
 * first step then shows in the same frame. Only one chapter on, and not on the final frame (final keeps #701's rule: a
 * step still showing there shows nothing more). A step that waits for the learner's OK is not stuck: its next step's
 * `when` holds from the start.
 */
function skipStuck(r: TutorialRunner, frame: Frame): TutorialRunner {
  const step = stepOf(r);
  if (step === undefined || (r.active ? step.okGoesOn === true : triggerMatches(step.when, frame))) return r;
  const next = r.lesson.chapters[r.chapter + 1];
  if (next === undefined || !triggerMatches(next.steps[0]!.when, frame)) return r;
  return { ...r, chapter: r.chapter + 1, step: 0, active: false, filled: null };
}

/** The piece `step` explains now: `inReach` is the battleground the points can win, else the one shown until now
 *  (`before`), else the country it names. */
function pieceOf(step: Step, frame: Frame, before: TutorialPiece | null): TutorialPiece | null {
  const { piece } = step;
  if (piece === undefined) return null;
  if (typeof piece === "string" || !("inReach" in piece)) return piece;
  const side = frame.viewer === "sae" ? "sae" : "lio";
  const id = inReach(frame, side, piece.inReach)?.id;
  return id === undefined && before !== null ? before : { country: id ?? piece.inReach };
}

/** `r` with its step showing when the step's `when` is in `frame`; a live step's words are filled again at every frame
 *  while it shows, so they stay true after the learner's last answer too. */
function showStep(r: TutorialRunner, frame: Frame): TutorialRunner {
  const step = stepOf(r);
  if (step === undefined || !(r.active ? step.live === true : triggerMatches(step.when, frame))) return r;
  const piece = pieceOf(step, frame, r.filled?.piece ?? null);
  return { ...r, active: true, filled: { ...fillLine(step, frame, r.ruleset), piece } };
}

const SILENT = {
  coaching: null,
  why: null,
  inList: null,
  chapter: null,
  box: null,
  tip: null,
  style: null,
  piece: null,
  allows: () => true,
  unavailable: () => null,
} as const;

const over = (r: TutorialRunner): TutorialOutput => ({
  ...SILENT,
  runner: r.coachingOver ? r : { ...r, active: false, filled: null, tips: null, coachingOver: true },
  coachingOver: true,
});

/** Ends the coaching for this game at the learner's End coaching (#781): no words and no limits from now on. */
export const skipTutorial = (runner: TutorialRunner): TutorialOutput => over(runner);

/** What `r` shows in `frame`: its showing step, its first tip, or nothing. */
function outputOf(r: TutorialRunner, frame: Frame): TutorialOutput {
  const tip = r.tips?.waiting[0];
  if (tip !== undefined) {
    const { text, why, piece, id } = tip;
    return { ...SILENT, runner: r, coaching: text, why, piece, tip: id, style: "hint", coachingOver: false };
  }
  const chapter = chapterOf(r);
  if (chapter === undefined) return { ...SILENT, runner: r, coachingOver: false };
  const named = { runner: r, chapter: { id: chapter.id, title: chapter.title }, coachingOver: false };
  const { active, filled } = r;
  if (!active || filled === null) return { ...SILENT, ...named };
  const step = stepOf(r)!;
  const allow = step.style === "coach" ? (filled.allow ?? step.allow) : undefined;
  const { decision } = frame;
  return {
    ...named,
    coaching: filled.text,
    why: filled.why,
    inList: filled.inList ?? null,
    box: { number: r.chapter + 1, of: r.lesson.chapters.length },
    tip: null,
    style: step.style,
    piece: filled.piece,
    allows: (answer) => allow === undefined || allowed(allow, answer, decision, frame),
    unavailable: (answer) =>
      allow === undefined || decision === null || allowed(allow, answer, decision, frame)
        ? null
        : askLine(allow, answer, decision, frame),
  };
}

/** The coaching's last words, when what ends the tips is in `frame`; else null. They never limit an answer. */
function lastWords(r: TutorialRunner, frame: Frame): TutorialOutput | null {
  const ends = r.lesson.after?.ends;
  if (ends === undefined || !triggerMatches(ends.when, frame)) return null;
  return { ...over(r), coaching: fillText(ends.say, frame, r.ruleset), style: "hint" };
}

/**
 * The game's final frame. A game can end on the frame a step waits for, so its words arrive on the "over" frame; the
 * owner chose to show them there ("Show it at game end", #701). As in any frame, a showing step ends when its `until`
 * is in it; then the next step shows when its `when` is in it. The coaching ends in the same frame, so the line never
 * limits an answer.
 */
function final(runner: TutorialRunner, frame: Frame): TutorialOutput {
  const last = lastWords(runner, frame);
  if (last !== null) return last;
  const r = endShowing(runner, frame);
  const ended = over(r);
  if (r.coachingOver || r.active || r.tips !== null) return ended;
  const shown = showStep(r, frame);
  if (!shown.active) return ended;
  const { coaching, why, inList, chapter, box, style, piece } = outputOf(shown, frame);
  return { ...ended, coaching, why, inList, chapter, box, style, piece };
}

/**
 * Moves the lesson on by one frame. A showing step ends when its `until` is in a later frame, or, with no `until`,
 * after the one frame it showed in. Then, in the same frame, the next step shows when its `when` is in it. From the
 * frame the lesson's `after` starts in, whatever step was showing, the tips show instead.
 */
export function stepTutorial(runner: TutorialRunner, frame: Frame): TutorialOutput {
  if (runner.coachingOver) return over(runner);
  if (frame.view.public.status.kind !== "active") return final(runner, frame);
  const last = lastWords(runner, frame);
  if (last !== null) return last;
  const { after, chapters } = runner.lesson;
  if (after !== undefined && (runner.tips !== null || triggerMatches(after.from, frame))) {
    const tips = stepTips(runner.tips ?? noTips, after, frame, runner.ruleset);
    return outputOf({ ...runner, chapter: chapters.length, step: 0, active: false, filled: null, tips }, frame);
  }
  const r = endShowing(runner, frame);
  if (r.coachingOver) return over(r);
  return outputOf(showStep(skipStuck(r, frame), frame), frame);
}

/**
 * The learner's OK to the words showing in `frame`, the frame the runner is on: the next tip waiting shows, or, after
 * a step with `okGoesOn`, the next step when its `when` is in the same frame. For any other step nothing changes.
 */
export function okTutorial(runner: TutorialRunner, frame: Frame): TutorialOutput {
  if (runner.coachingOver) return over(runner);
  if (runner.tips !== null) return outputOf({ ...runner, tips: okTip(runner.tips, frame) }, frame);
  if (!runner.active || stepOf(runner)?.okGoesOn !== true) return outputOf(runner, frame);
  const r = advance(runner);
  return r.coachingOver ? over(r) : outputOf(showStep(r, frame), frame);
}
