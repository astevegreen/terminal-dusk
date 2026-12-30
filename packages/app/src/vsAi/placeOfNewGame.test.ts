// Where a new game against the AI is saved, and which saved game it would replace.
import { describe, expect, it } from "vitest";
import type { LocalMove } from "../transport/localMatch.ts";
import { placeOfNewGame } from "./placeOfNewGame.ts";
import { OTHER_RULES } from "./savedGame.ts";
import type { KeptAiGame, KeptSave } from "./savedGame.ts";

const MOVED: LocalMove[] = [{ side: "sae", decisionId: "d1", expectedSeq: 0, value: { kind: "yesNo", yes: true } }];
const kept = (slot: number, savedAt?: number, moves: readonly LocalMove[] = MOVED): KeptAiGame => ({
  v: 1,
  ruleset: "rules-now",
  game: "mapGame",
  human: "sae",
  tier: "easy",
  gameSeed: "a-seed",
  aiSeed: 1,
  moves,
  slot,
  ...(savedAt === undefined ? {} : { savedAt }),
});
const old = (slot: number): KeptSave => ({ slot, kind: OTHER_RULES });
const FULL = Array.from({ length: 20 }, (_, slot) => kept(slot, 100 + slot));
const place = (saves: readonly KeptSave[], limit: number, canOpen = () => true) => {
  const { slot, loses } = placeOfNewGame(saves, limit, canOpen);
  return [slot, loses?.slot ?? null];
};

describe("the place of a new game", () => {
  it.each<[string, KeptSave[], number, [number, number | null]]>([
    ["the first slot with nothing saved", [], 1, [0, null]],
    ["a free player's one game, which is lost", [kept(0, 5)], 1, [0, 0]],
    ["a game not moved in yet, which loses nothing", [kept(0, 5), kept(1, 6, [])], 20, [1, null]],
    ["a free player's save from other rules", [old(0)], 1, [0, null]],
    ["an unused slot for an owner", [kept(0, 5), kept(2, 6)], 20, [1, null]],
    ["an unused slot beside an owner's save from other rules", [old(0)], 20, [1, null]],
    ["the oldest game of a full owner", FULL, 20, [0, 0]],
    ["the save from other rules of a full owner", [...FULL.slice(0, 19), old(19)], 20, [19, null]],
    ["the oldest after a refund, even with an unused slot", [kept(1, 9), kept(3, 4), kept(4, 7)], 1, [3, 3]],
    ["a game saved before times were kept, as the oldest", [kept(0, 9), kept(1)], 1, [1, 1]],
  ])("is %s", (_what, saves, limit, expected) => {
    expect(place(saves, limit)).toEqual(expected);
  });

  it("is a free player's save whose game the app no longer has", () => {
    expect(place([kept(0, 5)], 1, () => false)).toEqual([0, null]);
  });
});
