// Hard's choices on fixed views (#1202): a faster state copy must not change what Hard picks. The answers below were
// recorded on main before the engine stopped copying the fixed map; each is Hard's answer, with a seeded search and no
// clock, to a card choice of a seeded six-region game played on by Medium. Game 3's third answer was recorded again when
// Medium began to weigh a realignment's draws and a card in play's later draw (an intended change of Medium's scoring,
// which Hard builds on). Game 4's third answer was recorded again when a tie of lead cards began to go to the side
// behind on the score track (#1256, an intended rules change), which moved that game before the third view. The second
// and third answers of games 2 to 4 were recorded again when Medium began to weigh what a play's event does (#1106,
// an intended change): it plays those games on differently, so Hard is asked about other positions there. Answers
// were recorded again when the card overhaul's batch 1 changed seven cards (#1106, an intended rules change): every
// game holds some of them at each view, above all Maastricht Treaty and Arrest of Aldrich Ames. All were recorded
// again for batch 2 (#1106): Kosovo War and Cuba's Special Period join the deck and Pristina Airport Dash leaves it,
// so every seeded deal changed, and Budapest Memorandum and NATO Enlargement play differently. All were recorded again for batch 3 (#1106): Korean Nuclear
// Crisis, Srebrenica and Dayton and Embassy Bombings join the deck and Al Jazeera Launches leaves it, so every seeded
// deal changed again, and Taiwan Strait Crisis and Asian Financial Crisis play differently. All were recorded again for
// batch 4 (#1106): Desert Storm Coalition, Oslo Accords, End of the Soviet Union, Handover of Hong Kong, Hainan Island
// Incident and Test Ban Treaty play differently, and five of them move the score. All were recorded again for
// batch 5 (#1106): South Africa Votes joins the deck, so every seeded deal changed, and Shanghai Five, Ruble Default and
// Second Chechen War play differently. All were recorded again for batch 6 (#1106): four cards left the deck, so every
// seeded deal changed, and Battle of Mogadishu plays differently. Answers were recorded again for batch 7 (#1106):
// Golden Shield and Rwandan Genocide play differently.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, Decision, PlayerView, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hardAnswer } from "./hard.ts";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame, pastOpening } from "./test/mapGames.ts";
import { applyTo } from "./test/testGames.ts";
import type { HardWeights } from "./types.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

const rules = FIRST_DECK_RULESET;
/** A smaller search than the app's, so the test stays quick; it still applies hundreds of answers per view. */
const SEARCH: HardWeights = { ...HARD_WEIGHTS, guesses: 4, candidates: 3 };
const SEEDS = [1, 2, 3, 4];
/** Which card choices of each game are asked: the 1st, 4th and 8th. */
const PICKED = [0, 3, 7];

const cardChoice = (d: Decision): boolean => d.kind === "playCardAs" || d.kind === "chooseCard";

/** The picked card-choice views of six-region game `seed`, played on by Medium, each with its side. */
function viewsOf(seed: number): { side: Side; view: PlayerView }[] {
  let state = pastOpening(rules, newSixRegionMapGame(seed));
  const random = seededRandom(seed);
  const found: { side: Side; view: PlayerView }[] = [];
  let choices = 0;
  for (let n = 0; n < 500 && state.public.status.kind === "active" && found.length < PICKED.length; n++) {
    const decision = state.public.pending[0]!;
    const view = viewFor(state, decision.side);
    if (cardChoice(decision) && PICKED.includes(choices++)) found.push({ side: decision.side, view });
    const value = mediumAnswer(rules, view, decision.side, MEDIUM_WEIGHTS, random)!;
    state = applyTo(rules, state, { decisionId: decision.id, side: decision.side, value }).state;
  }
  return found;
}

/** Hard's answers recorded on main, by seed, one per picked view. */
const choose = (card: string): AnswerValue => ({ kind: "chooseCard", card });
const play = (card: string, as: "event" | "points"): AnswerValue => ({ kind: "playCardAs", card, as });
const RECORDED: Record<number, AnswerValue[]> = {
  1: [choose("e1-lio-004"), play("e1-neu-010", "points"), choose("e1-sae-006")],
  2: [choose("e1-lio-001"), play("e1-sae-002", "points"), choose("e1-neu-002")],
  3: [choose("e1-lio-001"), play("e1-sae-002", "points"), choose("e1-lio-013")],
  4: [choose("e1-lio-001"), play("e1-neu-002", "points"), choose("e1-sae-002")],
};

describe("Hard's choices on fixed views", () => {
  it.each(SEEDS)(
    "game %i: the same answers as recorded on main",
    (seed) => {
      const answers = viewsOf(seed).map(({ side, view }, i) => hardAnswer(rules, view, side, SEARCH, seededRandom(i)));
      expect(answers).toHaveLength(PICKED.length);
      expect(answers).toEqual(RECORDED[seed]);
    },
    30_000,
  );
});
