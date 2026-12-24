// The tips that follow the tutorial's coached turn (owner, 24 Dec 2026; docs/design/tutorial.md, "Tips"): each shows
// once, the first time its moment comes, and never limits an answer. One shows at a time. It stays until the learner's
// OK or its `until`, and gives way to a newer tip once the learner has had a decision to make while it showed; a tip
// not yet seen waits behind the newer one. A tip with a `while` speaks of the board as it is: its words are filled again
// at each frame, and it goes, shown or still waiting, once its `while` no longer holds. If that was before the learner had
// a decision to make while it showed, it may come once more.
import type { Lesson, TutorialPiece } from "@terminal-dusk/content";
import type { Ruleset } from "@terminal-dusk/engine";
import type { Frame } from "../types.ts";
import { allHold, fillSay, fillText } from "./fill.ts";
import { triggerMatches } from "./matching.ts";

type After = NonNullable<Lesson["after"]>;
type Tip = After["tips"][number];
type Waiting = { id: string; text: string; why: string | null; piece: TutorialPiece | null; seen: boolean };
/** The tips said so far, by id, and those waiting for the learner, the first of them showing. Plain JSON. */
export type Tips = { said: string[]; waiting: Waiting[] };

export const noTips: Tips = { said: [], waiting: [] };

/** `waiting` with its first tip marked seen when the learner has a decision to make in `frame`. */
const shown = (waiting: Waiting[], frame: Frame): Waiting[] =>
  frame.decision?.side === frame.viewer ? waiting.map((w, i) => (i === 0 ? { ...w, seen: true } : w)) : waiting;

/** `tip`'s words filled from `frame`. */
const wordsOf = (tip: Tip, frame: Frame, ruleset: Ruleset): Pick<Waiting, "text" | "why"> => ({
  text: fillText(tip.say, frame, ruleset),
  why: tip.why === undefined ? null : fillSay(tip.why, frame, ruleset),
});

/** The tips brought up to `frame`. */
export function stepTips(tips: Tips, after: After, frame: Frame, ruleset: Ruleset): Tips {
  const tipOf = (id: string): Tip => after.tips.find((t) => t.id === id)!;
  const outdated = (w: Waiting): boolean => !allHold(tipOf(w.id).while ?? [], frame, ruleset);
  const kept = tips.waiting
    .filter((w) => {
      const { until } = tipOf(w.id);
      return !outdated(w) && (until === undefined || !triggerMatches(until, frame));
    })
    .map((w) => (tipOf(w.id).while === undefined ? w : { ...w, ...wordsOf(tipOf(w.id), frame, ruleset) }));
  // A tip that went out of date before the learner saw it has not been said: it may come at its next moment.
  const unsaid = new Set(tips.waiting.filter((w) => !w.seen && outdated(w)).map((w) => w.id));
  const fired = after.tips.filter(
    (t) => !tips.said.includes(t.id) && triggerMatches(t.when, frame) && allHold(t.if ?? [], frame, ruleset),
  );
  const fresh = fired.map((t): Waiting => ({
    id: t.id,
    ...wordsOf(t, frame, ruleset),
    piece: t.piece ?? null,
    seen: false,
  }));
  const waiting = fresh.length === 0 ? kept : [...fresh, ...kept.filter((w) => !w.seen)];
  const said = tips.said.filter((id) => !unsaid.has(id));
  return { said: [...said, ...fired.map((t) => t.id)], waiting: shown(waiting, frame) };
}

/** The tips after the learner's OK to the one showing. */
export const okTip = (tips: Tips, frame: Frame): Tips => ({ ...tips, waiting: shown(tips.waiting.slice(1), frame) });
