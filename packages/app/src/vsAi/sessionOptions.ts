// The options of one game against the AI on VsAiScreen: the chosen game's rules, match and card names (or the
// fixture's), fresh seeds or a saved game's, and the save that keeps an unfinished game on the device (Continue game).
import type { Side } from "@terminal-dusk/engine";
import type { KeyValueStore } from "../platform/storage.ts";
import type { AiTier, MakeAi } from "./aiOpponent.ts";
import { DEFAULT_TIER } from "./difficulty.tsx";
import { clearAiGame, saveAiGame } from "./savedGame.ts";
import type { SavedAiGame } from "./savedGame.ts";
import type { VsAiOptions } from "./session.ts";
import type { VsAiGame, VsAiScreenProps } from "./VsAiScreen.tsx";
import { createWorkerAi } from "./workerAi.ts";

export type SessionInputs = Readonly<
  Pick<VsAiScreenProps, "clock" | "newSeed" | "newAiSeed"> & {
    makeAi?: MakeAi | undefined;
    game?: VsAiGame | undefined;
    tier?: AiTier | undefined;
    store?: KeyValueStore | undefined;
  }
>;

/** The session for one game on this screen: the chosen game's rules, match and card names, or the fixture's. */
export function vsAiOptions(
  side: Side,
  { clock, newSeed, newAiSeed, makeAi = createWorkerAi, game, tier = DEFAULT_TIER, store }: SessionInputs,
  resume?: SavedAiGame,
): VsAiOptions {
  const gameSeed = resume?.gameSeed ?? newSeed();
  const aiSeed = resume?.aiSeed ?? newAiSeed();
  const saveKey = game?.saveKey;
  // One save on the device: a new game's first save takes the place of the last one, and a game over
  // clears it.
  const onSave =
    store && game && saveKey
      ? (moves: VsAiSavedMoves): Promise<boolean> | undefined => {
          if (moves === null) {
            void clearAiGame(store);
            return undefined;
          }
          return saveAiGame(store, {
            v: 1,
            ruleset: game.ruleset.id,
            game: saveKey,
            human: side,
            tier,
            gameSeed,
            aiSeed,
            moves,
          });
        }
      : undefined;
  return {
    human: side,
    gameSeed,
    aiSeed,
    clock,
    makeAi,
    tier,
    ...(game ? { ruleset: game.ruleset, makeMatch: game.makeMatch, label: game.cardName } : {}),
    ...(onSave ? { onSave } : {}),
    ...(resume ? { resume: resume.moves } : {}),
  };
}

type VsAiSavedMoves = Parameters<NonNullable<VsAiOptions["onSave"]>>[0];
