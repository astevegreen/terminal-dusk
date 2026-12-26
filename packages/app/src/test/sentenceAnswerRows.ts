// Era 1 to 3 cards whose rules text reads stiffly on a button, so each has labels of its own (#1106), as
// answerLines.test.ts's rows: [card, answering side, Yes, No]. The future cards' are in futureAnswerRows.ts.
import type { Side } from "@terminal-dusk/engine";

export const SENTENCE_ANSWER_ROWS: readonly (readonly [string, Side, string, string])[] = [
  [
    "e1-lio-002",
    "sae",
    "SAE spends 1 point on actions, then Escalation drops by 1.",
    "LIO loses 1 influence in Ukraine. Lasting: Hollow assurance.",
  ],
  [
    "e1-lio-013",
    "sae",
    "SAE adds 1 influence in Lebanon, and the score moves 1 towards LIO.",
    "Escalation drops by 1.",
  ],
  [
    "e1-lio-016",
    "sae",
    "Each of your spends is worth 1 less for the rest of this turn (never below 1).",
    "SAE loses 1 influence in Cuba, and LIO adds 1 there.",
  ],
  ["e1-sae-007", "lio", "SAE spends 2 points on one action.", "LIO loses 1 influence in Taiwan, and SAE adds 3 there."],
  [
    "e1-sae-012",
    "lio",
    "Draw from your Contingency deck: on 4 or more, SAE spends 1 point on actions; otherwise SAE spends 3 points on one action.",
    "SAE spends 2 points on one action.",
  ],
  [
    "e1-sae-014",
    "lio",
    "SAE adds 1 influence in North Korea, and Escalation drops by 1.",
    "LIO loses 1 influence in Japan, SAE adds 1 in South Korea, and Escalation rises by 1. Lasting: Korean Crisis.",
  ],
  [
    "e2-lio-004",
    "lio",
    "If LIO played this card, Escalation rises by 1. Then LIO spends 3 points on one action, and at the end of this turn SAE spends 1 point placing influence.",
    "LIO spends 2 points on one action, then Escalation drops by 1.",
  ],
  [
    "e2-lio-011",
    "sae",
    "Draw from your Contingency deck: on 4 or more, SAE adds 2 influence in Lebanon; otherwise LIO adds 2 influence in Syria.",
    "Escalation drops by 1.",
  ],
  [
    "e2-sae-001",
    "lio",
    "Draw from your Contingency deck: on 4 or more, LIO spends 1 point on actions; otherwise the score moves 2 towards SAE.",
    "SAE spends 1 point on actions.",
  ],
  [
    "e2-sae-005",
    "lio",
    "Each of your rival's spends is worth 1 less for the rest of this turn (never below 1).",
    "LIO spends 1 point placing influence.",
  ],
  [
    "e2-neu-005",
    "sae",
    "Draw from the playing side's Contingency deck: on 4 or more, SAE spends 3 points on one action; otherwise LIO spends 3 points on one action.",
    "LIO spends 1 point on actions, then SAE spends 1 point on actions.",
  ],
  [
    "e3-lio-002",
    "lio",
    "Draw from your Contingency deck (World deck if SAE played this). 4 or more: the score moves 1 towards LIO and LIO spends 1 point placing influence. Otherwise: SAE adds 2 in Pakistan.",
    "LIO adds 3 influence in Pakistan.",
  ],
  [
    "e3-lio-006",
    "lio",
    "LIO spends 2 points placing influence, then the score moves 1 towards LIO.",
    "LIO spends 3 points on one action.",
  ],
  [
    "e3-lio-009",
    "lio",
    "LIO adds 3 influence in Turkey.",
    "LIO adds 2 influence in Finland, then spends 1 point placing influence.",
  ],
  ["e3-lio-016", "lio", "LIO adds 3 influence in Syria, and SAE adds 1 in Turkey.", "LIO spends 1 point on actions."],
  [
    "e3-lio-018",
    "lio",
    "Escalation drops by 1, then SAE spends 1 point placing influence.",
    "SAE adds 3 influence in Iran, then LIO spends 1 point placing influence.",
  ],
  ["e3-sae-009", "sae", "SAE adds 3 influence in South Africa.", "SAE adds 2 influence in Brazil and 1 in India."],
  [
    "e3-sae-011",
    "lio",
    "The score moves 1 towards LIO, and at the end of this turn SAE spends 1 point placing influence.",
    "LIO adds 1 influence in Taiwan.",
  ],
  [
    "e3-sae-013",
    "lio",
    "LIO adds 3 influence in Greece, then SAE spends 1 point placing influence.",
    "LIO spends 1 point on actions.",
  ],
  [
    "e3-neu-003",
    "lio",
    "Escalation drops by 1, the score moves 1 towards LIO, and SAE spends 1 point placing influence.",
    "The score moves 1 towards SAE, then LIO spends 1 point on actions.",
  ],
  [
    "e3-neu-004",
    "lio",
    "LIO adds 1 influence in Germany, then SAE spends 1 point placing influence.",
    "SAE adds 1 influence in Italy and 1 in Greece.",
  ],
];
