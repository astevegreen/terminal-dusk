// The two lines under a yes/no card's Yes and No (#776; owner's note 3, docs/design/screen-layout.md): the card's own
// rules text for each answer, the "If yes, ..." and "if no, ..." parts after its question. A pure function over the
// rules text; no new card wording is written, only the card's own words picked out and tidied (the capital at the
// start, the full stop at the end, the brackets round a whole part dropped). Display data only.
// A card whose text has no such pair (a card that asks both sides, with "If LIO says yes", or one with no "if no"
// part), or whose lines are too long to read on a phone at once, has no lines: its Yes and No show bare.

/** The longest line, in characters, that the decision card shows under an answer; the e2e test measures the fit. */
export const YES_NO_LINE_MAX = 600;

export type YesNoLines = { yes: string; no: string };

const ASKS = "chooses: ";
const IF_YES = "If yes, ";
const IF_NO = /(?:; |\. )[Ii]f no, /;

/** The index of the first match of `pattern` (a sticky-free regex) outside any brackets, or -1. */
function topLevel(text: string, pattern: RegExp): { at: number; length: number } | undefined {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (depth === 0) {
      const hit = pattern.exec(text.slice(i));
      if (hit?.index === 0) return { at: i, length: hit[0].length };
    }
  }
  return undefined;
}

/** True when the brackets at the start of `text` close at its very end. */
function wrapped(text: string): boolean {
  if (!text.startsWith("(") || !text.endsWith(")")) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")") depth--;
    if (depth === 0) return i === text.length - 1;
  }
  return false;
}

/** One answer's part as a line: brackets round the whole part dropped, a capital first, one full stop last. */
function tidy(part: string): string {
  let text = part.trim();
  while (text.length > 0 && ";,.".includes(text.at(-1) ?? "")) text = text.slice(0, -1);
  if (wrapped(text)) text = text.slice(1, -1).trim();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/**
 * The card's "If yes" and "if no" lines from its rules text, or undefined when the text has no such pair or a line is
 * longer than `max` characters. The "no" part ends at its sentence, so what follows ("Lower Escalation by 1.") stays
 * on the card only.
 */
export function splitYesNo(rules: string | undefined, max: number = YES_NO_LINE_MAX): YesNoLines | undefined {
  if (rules === undefined) return undefined;
  const asks = rules.indexOf(ASKS);
  const end = asks < 0 ? -1 : rules.indexOf("?", asks);
  if (end < 0) return undefined;
  const after = rules.slice(end + 1).trim();
  if (!after.startsWith(IF_YES)) return undefined;
  const body = after.slice(IF_YES.length);
  const marker = topLevel(body, IF_NO);
  if (marker === undefined) return undefined;
  const noPart = body.slice(marker.at + marker.length);
  const stop = topLevel(noPart, /\. /);
  const lines = {
    yes: tidy(body.slice(0, marker.at)),
    no: tidy(stop === undefined ? noPart : noPart.slice(0, stop.at)),
  };
  return lines.yes.length > max || lines.no.length > max ? undefined : lines;
}
