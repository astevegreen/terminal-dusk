// Era 1 to 3 cards whose rules text reads stiffly on a button, so each has labels of its own (#1106), as
// answerLines.test.ts's rows: [card, answering side, Yes, No]. The future cards' are in futureAnswerRows.ts.
import type { Side } from "@terminal-dusk/engine";

/** One block a card: its id and the side that answers, then its two lines as that side reads them. */
const LINES = `
e1-lio-002 sae
Yes: SAE spends 1 point on actions, then Escalation drops by 1.
No: LIO loses 1 influence in Ukraine. Lasting: Hollow assurance.

e1-lio-013 sae
Yes: SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO.
No: Escalation drops by 1.

e1-lio-016 sae
Yes: Each of your spends is worth 1 less for the rest of this turn (never below 1).
No: SAE loses 1 influence in Cuba, and LIO adds 1 there.

e1-sae-007 lio
Yes: SAE spends 2 points on one action.
No: LIO loses 1 influence in Taiwan, and SAE adds 3 there.

e1-sae-012 lio
Yes: Draw from your Contingency deck: on 4 or more, SAE spends 1 point on actions; otherwise SAE spends 3 points on one action.
No: SAE spends 2 points on one action.

e1-sae-014 lio
Yes: SAE adds 1 influence in North Korea, and Escalation drops by 1.
No: LIO loses 1 influence in Japan, SAE adds 1 in South Korea, and Escalation rises by 1. Lasting: Korean Crisis.

e2-lio-004 lio
Yes: If LIO played this card, Escalation rises by 1. Then LIO spends 3 points on one action, and at the end of this turn SAE spends 1 point placing influence.
No: LIO spends 2 points on one action, then Escalation drops by 1.

e2-lio-011 sae
Yes: Draw from your Contingency deck: on 4 or more, SAE adds 2 influence in Lebanon; otherwise LIO adds 2 influence in Syria.
No: Escalation drops by 1.

e2-sae-001 lio
Yes: Draw from your Contingency deck: on 4 or more, LIO spends 1 point on actions; otherwise the score moves 2 towards SAE.
No: SAE spends 1 point on actions.

e2-sae-005 lio
Yes: Each of your rival's spends is worth 1 less for the rest of this turn (never below 1).
No: LIO spends 1 point placing influence.

e2-neu-005 sae
Yes: Draw from the playing side's Contingency deck: on 4 or more, SAE spends 3 points on one action; otherwise LIO spends 3 points on one action.
No: LIO spends 1 point on actions, then SAE spends 1 point on actions.

e3-lio-002 lio
Yes: Draw from your Contingency deck (World deck if SAE played this). 4 or more: the score moves 1 towards LIO and LIO spends 1 point placing influence. Otherwise: SAE adds 2 in Pakistan.
No: LIO adds 3 influence in Pakistan.

e3-lio-006 lio
Yes: LIO spends 2 points placing influence, then the score moves 1 towards LIO.
No: LIO spends 3 points on one action.

e3-lio-009 lio
Yes: LIO adds 3 influence in Turkey.
No: LIO adds 2 influence in Finland, then spends 1 point placing influence.

e3-lio-016 lio
Yes: LIO adds 3 influence in Syria, and SAE adds 1 in Turkey.
No: LIO spends 1 point on actions.

e3-lio-018 lio
Yes: Escalation drops by 1, then SAE spends 1 point placing influence.
No: SAE adds 3 influence in Iran, then LIO spends 1 point placing influence.

e3-sae-009 sae
Yes: SAE adds 3 influence in South Africa.
No: SAE adds 2 influence in Brazil and 1 in India.

e3-sae-011 lio
Yes: The score moves 1 towards LIO, and at the end of this turn SAE spends 1 point placing influence.
No: LIO adds 1 influence in Taiwan.

e3-sae-013 lio
Yes: LIO adds 3 influence in Greece, then SAE spends 1 point placing influence.
No: LIO spends 1 point on actions.

e3-neu-003 lio
Yes: Escalation drops by 1, the score moves 1 towards LIO, and SAE spends 1 point placing influence.
No: The score moves 1 towards SAE, then LIO spends 1 point on actions.

e3-neu-004 lio
Yes: LIO adds 1 influence in Germany, then SAE spends 1 point placing influence.
No: SAE adds 1 influence in Italy and 1 in Greece.
`;

const BLOCK = /^(\S+) (lio|sae)\nYes: (.+)\nNo: (.+)$/;

export const SENTENCE_ANSWER_ROWS: readonly (readonly [string, Side, string, string])[] = LINES.trim()
  .split("\n\n")
  .map((block) => {
    const [, card, side, yes, no] = BLOCK.exec(block) ?? [];
    if (card === undefined || yes === undefined || no === undefined) throw new Error(`Not a card's lines: ${block}`);
    return [card, side as Side, yes, no];
  });
