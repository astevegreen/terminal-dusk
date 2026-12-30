// The unfinished games against the AI kept on the device, so Continue game has them to open (docs/design/screen-layout.md,
// "Home menu screens"): one for a free player, up to 20 for an owner of the Full Game. Each has a slot, a storage key of
// its own, so a running game writes to its own save only; placeOfNewGame.ts chooses a new game's slot. A save is the
// moves the host accepted, with the seeds, side, difficulty and which game it is. A resumed game replays the moves through the host (transport/localMatch.ts), so the app never stores GameState.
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

/** How many unfinished games are kept: a free player's one, and an owner's (docs/architecture.md, "The free and paid
 *  limits"). An owner's number is also how many slots there are, for everybody. */
export const FREE_SAVED_GAMES = 1;
export const OWNER_SAVED_GAMES = 20;

/** The storage key of a slot, from 0 (Platform.storage, Decision 7). The first is the one save of earlier versions, so
 *  a game saved then is still there. */
export const savedAiGameKey = (slot: number): string => (slot === 0 ? "vsAi.savedGame" : `vsAi.savedGame.${slot + 1}`);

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
  /** When it was last saved, in milliseconds; a save from before this was kept has none. */
  savedAt?: number;
};

/** A saved game with the slot it is kept in. */
export type KeptAiGame = SavedAiGame & Readonly<{ slot: number }>;
/** What a slot in use holds: a game, or one from other rules, of which nothing else is known. */
export type KeptSave = KeptAiGame | Readonly<{ slot: number; kind: typeof OTHER_RULES }>;

export const isFromOtherRules = (kept: KeptSave): kept is Exclude<KeptSave, KeptAiGame> => "kind" in kept;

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
  const { ruleset = LEGACY_RULESET, game, human, tier, gameSeed, aiSeed, moves, savedAt } = saved;
  if (typeof ruleset !== "string") return null;
  if (ruleset !== current) return OTHER_RULES;
  const games: readonly unknown[] = SAVED_GAMES;
  const tiers: readonly unknown[] = AI_TIERS;
  if (!games.includes(game) || !isSide(human) || !tiers.includes(tier)) return null;
  if (typeof gameSeed !== "string" || !isWhole(aiSeed)) return null;
  if (!Array.isArray(moves) || !moves.every(isMove)) return null;
  return {
    v: 1,
    ruleset,
    game: game as SavedGameKey,
    human,
    tier: tier as AiTier,
    gameSeed,
    aiSeed,
    moves,
    ...(isWhole(savedAt) ? { savedAt } : {}),
  };
}

async function readSlot(store: KeyValueStore, slot: number, current: RulesetId): Promise<KeptSave | null> {
  const key = savedAiGameKey(slot);
  const text = await store.get(key);
  const saved = parseSavedGame(text, current);
  if (saved === OTHER_RULES) return { slot, kind: OTHER_RULES };
  if (saved !== null) return { ...saved, slot };
  if (text !== null) await store.remove(key);
  return null;
}

/** Every slot in use, in slot order, for a player of the `current` rules (parseSavedGame); a save that can't be read is
 *  removed. All slots are read, whoever asks: a buyer's games can still be finished after a refund. */
export async function readAiGames(store: KeyValueStore, current: RulesetId): Promise<KeptSave[]> {
  const slots = Array.from({ length: OWNER_SAVED_GAMES }, (_, slot) => readSlot(store, slot, current));
  return (await Promise.all(slots)).filter((kept) => kept !== null);
}

/**
 * Keeps `game` in `slot`, in place of what was there. Resolves to whether the store kept it: a store that drops a write
 * (a private window, a full disk) reads back something else (#1156, P11).
 */
export async function saveAiGame(store: KeyValueStore, slot: number, game: SavedAiGame): Promise<boolean> {
  const key = savedAiGameKey(slot);
  const text = JSON.stringify(game);
  await store.set(key, text);
  return (await store.get(key)) === text;
}

export function clearAiGame(store: KeyValueStore, slot: number): Promise<void> {
  return store.remove(savedAiGameKey(slot));
}
