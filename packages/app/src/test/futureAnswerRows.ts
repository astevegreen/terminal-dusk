// The six future cards' yes/no labels (#1106), as answerLines.test.ts's rows: [card, answering side, Yes, No].
import type { Side } from "@terminal-dusk/engine";

/** Open-Weight Model Leak's two labels, for `side`, whose rival is `rival`: it asks whichever side plays it. */
const SHIPS = (side: string, rival: string): readonly [string, string] => [
  `${rival} spends 1 point on actions, then ${side} spends 3 points on one action.`,
  `Draw from your Contingency deck. 4 or more: ${side} spends 2 points on one action. Otherwise: ${rival} spends 1 point on actions, then ${side} spends 2 points on one action.`,
];

/** The other five, by card. Raid on Caracas has its own labels: the automatic "No" says "add 1 SAE influence in Taiwan" twice over. */
const ONE_ASKED: Readonly<Record<string, readonly [Side, string, string]>> = {
  "ef-lio-001": ["lio", "Add 2 LIO influence in Ukraine.", "Add 3 LIO influence in Poland."],
  "ef-sae-001": [
    "lio",
    "Add 3 SAE influence in India, then SAE spends 1 point on actions.",
    "SAE spends 2 points on one action.",
  ],
  "ef-sae-002": [
    "lio",
    "SAE spends 1 point on actions.",
    "Remove 1 LIO influence from Poland, then add 2 SAE influence in Poland.",
  ],
  "ef-lio-003": [
    "sae",
    "The score moves 1 towards SAE.",
    "SAE adds 1 influence in Taiwan (2 if Precedent set is lasting).",
  ],
  "ef-neu-003": [
    "lio",
    "Add 3 LIO influence in Saudi Arabia, then add 2 SAE influence in Taiwan.",
    "Add 3 SAE influence in Iran, then LIO spends 1 point on actions.",
  ],
};

export const FUTURE_ANSWER_ROWS: readonly (readonly [string, Side, string, string])[] = [
  ["ef-neu-001", "lio", ...SHIPS("LIO", "SAE")],
  ["ef-neu-001", "sae", ...SHIPS("SAE", "LIO")],
  ...Object.entries(ONE_ASKED).map(([card, labels]) => [card, ...labels] as const),
];
