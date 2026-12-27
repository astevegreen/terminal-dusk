// Fills a tutorial line from the live game (#699; docs/design/tutorial.md, "Numbers and places come from the live
// game"): picks the first variant whose conditions all hold, then fills each `{slot:arg}` of its words. It reads the
// learner's frame (its public part only) and the ruleset's card data, never GameState (hard rule 2), the clock or
// randomness. A slot or condition it cannot work out throws, so a line never shows blank or wrong text.
import { splitLine, type Condition } from "@terminal-dusk/content";
import type { Ruleset, Side } from "@terminal-dusk/engine";
import type { Frame } from "../types.ts";
import * as board from "./liveBoard.ts";
import * as live from "./livePoints.ts";
import type { Matcher } from "./matching.ts";

/** A line as a lesson gives it: its words and, for a step, its variants. */
export type Line = Words & {
  variants?: readonly (Words & { if: readonly Condition[]; allow?: readonly Matcher[] })[];
};
/** Words and fuller words, with those for the List where the words speak of the drawn map. */
type Words = { say: Say; why?: Say; inList?: { say: Say; why?: Say } };
/** One line, or several shown together (Decision (architect), #701). */
type Say = string | readonly string[];

type FilledWords = { text: string; why: string | null };
/** The variant chosen (its index, or null for the line's own words), its filled text and fuller words (`why`, null when
 *  it has none), the same for the List when it has its own, and its own allow, if any. */
export type Filled = FilledWords & {
  variant: number | null;
  inList?: FilledWords;
  allow?: readonly Matcher[];
};

/** Era 1's turns: a game no longer than this ends when Era 1 does (docs/design/eras.md). */
const ERA_1_TURNS = 3;

const { fail } = live;
const isSide = (arg: string): arg is Side => arg === "lio" || arg === "sae";
const sideOf = (arg: string): Side => (isSide(arg) ? arg : fail(`"${arg}" is not a side.`));

/** The learner's side: a frame for a player, never a spectator's. */
function learner(frame: Frame): Side {
  return isSide(frame.viewer) ? frame.viewer : fail("a spectator's frame has no learner.");
}

/** Whether `c` holds in `frame` now. */
function holds(c: Condition, frame: Frame, ruleset: Ruleset): boolean {
  const view = frame.view;
  const me = learner(frame);
  switch (c.kind) {
    case "noInfluence":
      return live.influenceIn(view, c.side).length === 0;
    case "noOpenTarget":
      return !live.hasOpenTarget(view, c.side);
    case "modifierInForce":
      return view.public.modifiers.some((m) => m.source === c.card);
    case "pointsBeforeEqualsAfter": {
      const card = live.cardIn(ruleset, c.card);
      return live.pointsBefore(view, card, me) === live.cardPoints(view, card, me);
    }
    case "pointsBelowTechRaceCost":
      return live.cardPoints(view, live.cardIn(ruleset, c.card), c.side) < live.raceCost(view, c.side);
    case "resultBelowDraw":
      return live.belowDraw(view, live.cardIn(ruleset, c.card), me) > 0;
    case "resultAboveDraw":
      return live.belowDraw(view, live.cardIn(ruleset, c.card), me) < 0;
    case "onePoint":
      return live.cardPoints(view, live.cardIn(ruleset, c.card), me) === 1;
    case "gameOver":
      return view.public.status.kind !== "active";
    case "oneEraGame":
      return view.public.turns <= ERA_1_TURNS;
    case "nothingInReach":
      return board.inReach(frame, me, c.country) === null;
    case "offers":
      return ((frame.decision?.options as { actions?: string[] } | undefined)?.actions ?? []).includes(c.action);
    case "regionClosed":
      return board.closedNames(view).length > 0;
    case "crisisNext":
      return board.crisisNext(view);
    case "lastPlay":
      return board.isLastPlay(view, c.side);
    case "credibilityOwed":
      return board.credibilityOwed(view, c.side) > 0 && live.hasOpenTarget(view, c.side);
  }
}

/** Whether every one of `conditions` holds in `frame` now. */
export const allHold = (conditions: readonly Condition[], frame: Frame, ruleset: Ruleset): boolean =>
  conditions.every((c) => holds(c, frame, ruleset));

/** "A", "A and B", "A, B and C". */
const joined = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** The text slot `{slot:arg}` stands for in `frame`. */
function slotText(slot: string, arg: string, frame: Frame, ruleset: Ruleset): string {
  const view = frame.view;
  const me = learner(frame);
  const card = () => live.cardIn(ruleset, arg);
  const names = (list: string[]) => (list.length > 0 ? list.join(", ") : fail(`{${slot}:${arg}} names no country.`));
  // The places that the points now being spent pay for; "none ..." when they pay for none of them.
  const places = (list: string[]) => {
    const paid = live.payable(frame, sideOf(arg), list);
    return list.length > 0 && paid.length === 0 ? live.NONE_PAYABLE : names(paid);
  };
  switch (slot) {
    case "cardPoints":
    case "pointsAfter":
      return String(live.cardPoints(view, card(), me));
    case "pointsBefore":
      return String(live.pointsBefore(view, card(), me));
    case "modifierTakesOff":
      return String(live.modifierTakesOff(view, card(), me));
    case "eventPoints":
      return String(live.eventPoints(view, card(), me));
    case "techRaceCost":
      return String(live.raceCost(view, sideOf(arg)));
    case "influenceIn":
      return places(live.influenceIn(view, sideOf(arg)));
    case "homeNeighbours":
      return places(live.homeNeighbours(view, sideOf(arg)));
    case "belowDraw": {
      // "0 below" and "above" are not approved words: the line's own words cover 4 points, and more has no words yet.
      const below = live.belowDraw(view, card(), me);
      return below > 0 ? String(below) : fail(`{belowDraw:${arg}} is ${below}: the result is not below the draw.`);
    }
    case "aboveDraw": {
      const above = -live.belowDraw(view, card(), me);
      return above > 0 ? String(above) : fail(`{aboveDraw:${arg}} is ${above}: the result is not above the draw.`);
    }
    case "interveneExample":
      return live.interveneExample(frame, sideOf(arg));
    case "inReachCountry":
      return (board.inReach(frame, me, arg) ?? fail(`no battleground is in reach.`)).name;
    case "inReachNeeds":
      return String((board.inReach(frame, me, arg) ?? fail(`no battleground is in reach.`)).needs);
    case "escalation":
      return String(view.public.escalation ?? fail("the game has no Escalation."));
    case "closedRegions": {
      const closed = board.closedNames(view);
      return closed.length > 0 ? joined(closed) : fail("no region is closed.");
    }
    case "credibilityOwed":
      return String(board.credibilityOwed(view, sideOf(arg)));
    default:
      return fail(`unknown slot "${slot}".`);
  }
}

/** Throws unless `frame` comes from `ruleset`: its slots and conditions read that ruleset's cards. */
function sameRuleset(frame: Frame, ruleset: Ruleset): void {
  if (frame.ruleset !== ruleset.id) fail(`the frame is from ruleset ${frame.ruleset}, not ${ruleset.id}.`);
}

/** `words` with every slot filled from `frame`. A frame from another ruleset throws, even for words with no slot. */
export function fillText(words: string, frame: Frame, ruleset: Ruleset): string {
  sameRuleset(frame, ruleset);
  const split = splitLine(words);
  if ("error" in split) return fail(`the line has ${split.error}.`);
  let previous = "";
  return split.pieces
    .map((p) => {
      previous = "slot" in p ? slotText(p.slot, p.arg, frame, ruleset) : agree(previous, p.text);
      return previous;
    })
    .join("");
}

/**
 * `text` after the filled `number`: a leading " point" or " points" reads "point" after 1 and "points" after any
 * other number (owner, 27 Nov 2026, #701: "a filled number of points always reads 1 point or N points").
 */
function agree(number: string, text: string): string {
  if (!/^\d+$/.test(number)) return text;
  return text.replace(/^( more)? points?\b/, (_, more = "") => `${more} ${number === "1" ? "point" : "points"}`);
}

/** `say` filled: several lines are each filled, then shown together as paragraphs. */
export function fillSay(say: Say, frame: Frame, ruleset: Ruleset): string {
  return typeof say === "string"
    ? fillText(say, frame, ruleset)
    : say.map((l) => fillText(l, frame, ruleset)).join("\n\n");
}

/** Picks `line`'s variant for `frame` and fills its words. */
export function fillLine(line: Line, frame: Frame, ruleset: Ruleset): Filled {
  sameRuleset(frame, ruleset);
  const variants = line.variants ?? [];
  const index = variants.findIndex((v) => allHold(v.if, frame, ruleset));
  const chosen = index < 0 ? undefined : variants[index]!;
  const { say, inList } = chosen ?? line;
  const why = chosen?.why ?? line.why;
  const fill = (words: Say, fuller: Say | undefined): FilledWords => ({
    text: fillSay(words, frame, ruleset),
    why: fuller === undefined ? null : fillSay(fuller, frame, ruleset),
  });
  return {
    variant: chosen === undefined ? null : index,
    ...fill(say, why),
    ...(inList === undefined ? {} : { inList: fill(inList.say, inList.why ?? why) }),
    ...(chosen?.allow === undefined ? {} : { allow: chosen.allow }),
  };
}
