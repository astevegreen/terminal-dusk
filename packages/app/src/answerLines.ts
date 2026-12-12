// The two lines under a yes/no card's Yes and No (#776, #821): the card's own answer labels from its card data when it
// has them, with {side} and {rival} filled in for the side that answers; else its "If yes" and "if no" lines from its
// rules text (yesNoLines.ts); else none. Display data only.
import type { CardId, Side } from "@terminal-dusk/engine";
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

/** The lines for `card`'s Yes and No when `side` answers; `rules` is the card's rules text, if the caller has it. */
export function answerLines(card: CardId | undefined, side: Side, rules: string | undefined): YesNoLines | undefined {
  if (card === undefined) return undefined;
  const own = firstDeckCardAnswers(card);
  if (own === undefined) return splitYesNo(rules);
  return { yes: fillAnswer(own.yes, side), no: fillAnswer(own.no, side) };
}
