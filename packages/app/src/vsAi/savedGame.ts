// The unfinished game against the AI kept on the device, so Continue game has one to open (docs/design/screen-layout.md,
// "Home menu screens"). One save only: the moves the host accepted, with the seeds, side, difficulty and which game it
// is. A resumed game replays the moves through the host (transport/localMatch.ts), so the app never stores GameState.
//
// A save names the ruleset it was played under. After a rules change its moves would mean something else, so it is never
// replayed: the player is told (home/ContinueScreen.tsx), and it stays until they remove it or a new game replaces it.
//
// The game seed is kept here. In a game against the AI the host runs on this device (Decision 3), so the seed is
// already in its memory; the save stays in this device's storage, is sent to no server, other player, log or test
// snapshot, and the AI still sees only its own view. Nothing may send this save anywhere.
import type { RulesetId, Side } from "@terminal-dusk/engine";
import type { KeyValueStore } from "../platform/storage.ts";
import type { LocalMove } from "../transport/localMatch.ts";
import type { AiTier } from "./aiOpponent.ts";
import { AI_TIERS } from "./difficulty.tsx";

/** The storage key of the saved game (Platform.storage, Decision 7), beside `vsAi.difficulty`. */
export const SAVED_AI_GAME_KEY = "vsAi.savedGame";

/** The games a save may name: the `saveKey` of the games the home menu's AI entries open (appGames.ts). */
export const SAVED_GAMES = ["mapGame", "freeMapGame", "futureGame"] as const;
export type SavedGameKey = (typeof SAVED_GAMES)[number];

/**
 * The ruleset of a save that names none: the one in force when saves began to name it (#1106). It is about those old
 * saves only, so it never changes with the rules.
 */
export const LEGACY_RULESET: RulesetId = "first-deck-e52ecf0d2da0-deb5cc2589c2";

/** What reading gives for a save played under other rules than the ones asked about. */
export const OTHER_RULES = "otherRules";

export type SavedAiGame = {
  v: 1;
  /** The id of the ruleset the game was played under. */
  ruleset: RulesetId;
  game: SavedGameKey;
  human: Side;
  tier: AiTier;
  gameSeed: string;
  aiSeed: number;
  moves: readonly LocalMove[];
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isSide = (v: unknown): v is Side => v === "lio" || v === "sae";
const isWhole = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);

/** A move of the right shape; the host checks the answer itself when the move is replayed. */
function isMove(v: unknown): v is LocalMove {
  if (!isObject(v) || !isSide(v.side)) return false;
  if (v.resign === true) return Object.keys(v).length === 2;
  return (
    typeof v.decisionId === "string" && isWhole(v.expectedSeq) && isObject(v.value) && typeof v.value.kind === "string"
  );
}

/**
 * The saved game in `text`, `OTHER_RULES` when it was not played under `current`, or null when there is none or it
 * can't be read. The rules come first: a save from other rules is never judged broken by what this build knows.
 */
export function parseSavedGame(text: string | null, current: RulesetId): SavedAiGame | typeof OTHER_RULES | null {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? "null");
  } catch {
    return null;
  }
  if (!isObject(saved) || saved.v !== 1) return null;
  const { ruleset = LEGACY_RULESET, game, human, tier, gameSeed, aiSeed, moves } = saved;
  if (typeof ruleset !== "string") return null;
  if (ruleset !== current) return OTHER_RULES;
  const games: readonly unknown[] = SAVED_GAMES;
  const tiers: readonly unknown[] = AI_TIERS;
  if (!games.includes(game) || !isSide(human) || !tiers.includes(tier)) return null;
  if (typeof gameSeed !== "string" || !isWhole(aiSeed)) return null;
  if (!Array.isArray(moves) || !moves.every(isMove)) return null;
  return { v: 1, ruleset, game: game as SavedGameKey, human, tier: tier as AiTier, gameSeed, aiSeed, moves };
}

/** What is saved, for a player of the `current` rules (parseSavedGame); a save that can't be read is removed. */
export async function readAiGame(
  store: KeyValueStore,
  current: RulesetId,
): Promise<SavedAiGame | typeof OTHER_RULES | null> {
  const text = await store.get(SAVED_AI_GAME_KEY);
  const saved = parseSavedGame(text, current);
  if (saved === null && text !== null) await store.remove(SAVED_AI_GAME_KEY);
  return saved;
}

/**
 * Keeps `game` as the one saved game, in place of any other. Resolves to whether the store kept it: a store that
 * drops a write (a private window, a full disk) reads back something else (#1156, P11).
 */
export async function saveAiGame(store: KeyValueStore, game: SavedAiGame): Promise<boolean> {
  const text = JSON.stringify(game);
  await store.set(SAVED_AI_GAME_KEY, text);
  return (await store.get(SAVED_AI_GAME_KEY)) === text;
}

export function clearAiGame(store: KeyValueStore): Promise<void> {
  return store.remove(SAVED_AI_GAME_KEY);
}
