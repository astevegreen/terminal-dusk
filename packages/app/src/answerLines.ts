// The two lines under a yes/no card's Yes and No (#776, #821): the card's own answer labels from its card data when it
// has them (the answering side's own where the card holds a pair for each side, #1106), with {side} and {rival}
// filled in for the side that answers; else its "If yes" and "if no" lines from its rules text (yesNoLines.ts); else
// none. A spend whose points the modifiers in force change says what it is worth now, by the engine's own rule (the
// host's eventSpendNow). Display data only.
import type { ActiveModifier, CardId, Side } from "@terminal-dusk/engine";
import { eventSpendNow } from "@terminal-dusk/host";
import { firstDeckCardAnswers } from "@terminal-dusk/host/first-deck";
import { SIDE_NAME } from "./displayText.ts";
import { splitYesNo } from "./yesNoLines.ts";
import type { YesNoLines } from "./yesNoLines.ts";

/**
 * A label with {side} (who answers) and {rival} (the other side) filled in, each marked as who it is to the player
 * answering: "LIO (you)", "SAE (your rival)", and "your" for {side}'s (#1156, G4).
 */
export function fillAnswer(label: string, side: Side): string {
  const rival = side === "lio" ? "sae" : "lio";
  return label
    .replaceAll("{side}'s", "your")
    .replaceAll("{rival}'s", "your rival's")
    .replaceAll("{side}", `${SIDE_NAME[side]} (you)`)
    .replaceAll("{rival}", `${SIDE_NAME[rival]} (your rival)`);
}

/** What changes a spend's points now: the modifiers in force, and whether both sides answer at once, in secret. */
export type Now = { modifiers: readonly Pick<ActiveModifier, "mod">[]; together: boolean };

// "LIO spends 2 points", or "then spends 1 point" for a spender the sentence named earlier.
const SPEND = /(?:\b(LIO|SAE|[Ee]ach side)(?: \((?:you|your rival)\))?|\bthen) spends (\d+) points?\b/g;
// The side a sentence's earlier clause is about: "LIO (you) adds ...".
const SUBJECT = /\b(LIO|SAE)(?: \((?:you|your rival)\))? [a-z]+s\b/g;

/** Whether the spend between `before` and `after`, in one sentence, is made at the turn's end. */
function atTurnEnd(before: string, after: string): boolean {
  if (!after.startsWith(" placing influence")) return false;
  return /at the end of this turn/i.test(before) || /^[^.]*at the end of the turn/.test(after);
}

/**
 * `line` with "(worth 2 now)" after each spend made at once that the modifiers in force change; the worth of one at
 * the turn's end isn't known yet. When both sides answer at once, the rival's own answer may add a modifier first,
 * so only `side`'s spends are worked out.
 */
export function worthNow(line: string, side: Side, now: Now): string {
  return line.replace(SPEND, (spend: string, named: string | undefined, printed: string, at: number) => {
    const before = line.slice(0, at).split(". ").at(-1)!;
    if (atTurnEnd(before, line.slice(at + spend.length))) return spend;
    const who = named ?? [...before.matchAll(SUBJECT)].at(-1)?.[1];
    if (who === undefined) return spend;
    const both = who !== "LIO" && who !== "SAE";
    const sides: Side[] = both ? ["lio", "sae"] : [who === "LIO" ? "lio" : "sae"];
    const worth = sides
      .filter((s) => s === side || !now.together)
      .map((s) => ({ s, points: eventSpendNow(Number(printed), now.modifiers, s) }))
      .filter(({ points }) => points !== Number(printed));
    if (worth.length === 0) return spend;
    const said = worth.map(({ s, points }) => (both ? `${points} now for ${SIDE_NAME[s]}` : `${points} now`));
    return `${spend} (worth ${said.join(", ")})`;
  });
}

/**
 * The lines for `card`'s Yes and No when `side` answers; `rules` is the card's rules text, if the caller has it. With
 * `now`, each spend also says what it is worth with the modifiers in force.
 */
export function answerLines(
  card: CardId | undefined,
  side: Side,
  rules: string | undefined,
  now?: Now,
): YesNoLines | undefined {
  if (card === undefined) return undefined;
  const own = firstDeckCardAnswers(card, side);
  const lines = own ? { yes: fillAnswer(own.yes, side), no: fillAnswer(own.no, side) } : splitYesNo(rules);
  if (lines === undefined || now === undefined) return lines;
  return { yes: worthNow(lines.yes, side, now), no: worthNow(lines.no, side, now) };
}
