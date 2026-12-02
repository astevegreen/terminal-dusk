// Shared setup of the harness tests (harness.test.ts and harnessChecks.test.ts): a one-turn game with known cards.
import { createGame, seedHash } from "@terminal-dusk/engine";
import type { GameState, Setup } from "@terminal-dusk/engine";
import { ruleset } from "./play.ts";

export const SEED = "harness-seed";
export const DECK = ["c6", "c7", "c8", "c9", "c10", "c11", "c12", "c13", "c14"];

export const harnessSetup: Setup = {
  seedHash: seedHash(SEED),
  hands: { lio: ["c1", "c4"], sae: ["c2", "c5"] },
  deck: DECK,
  turns: 1,
  playsPerTurn: 1,
  handSize: 2,
  contingency: { lio: [1, 2, 3, 4, 5, 6], sae: [1, 2, 3, 4, 5, 6], world: [1, 2, 3, 4, 5, 6] },
};

/**
 * A new game; by default one turn of one play each, with known cards: LIO holds its cards c1 and c4,
 * SAE its cards c2 and c5, the draw pile is c6 to c14.
 */
export function started(setup: Setup = harnessSetup, seed = SEED): GameState {
  const r = createGame(ruleset, setup, seed);
  if (!r.ok) throw new Error(`createGame failed: ${r.error.code}`);
  return r.value.state;
}
