// The GiftCodeStore contract (Tier 4 money review): what both MemoryGiftCodeStore and SupabaseGiftCodeStore must do
// when redeems arrive at the same moment. A code gives one copy however many calls race for it, a caller with no copy
// gets one copy however many codes it sends at once, and the wrong-guess limit holds however many guesses come
// together. One suite runs against the fake (stores.contract.test.ts) and the real tables and SQL function
// (stores.contract.stack.test.ts).
import type { Entitlement, PlayerId, Platform } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import { WRONG_GUESS_LIMIT } from "../../giftCodeStore.ts";
import type { GiftCodeStore, RedeemOutcome } from "../../giftCodeStore.ts";

/** A fresh store for one test, holding one unused code of each platform in `platforms`, in that order. */
export type GiftCodeWorld = {
  store: GiftCodeStore;
  /** The hashes of the codes the store was made with, in the order of `platforms`. */
  hashes: string[];
  /** A player who owns nothing yet. */
  player(): PlayerId;
  /** A hash no code has. */
  unknownHash(): string;
  /** What the player owns now. */
  owned(player: PlayerId): Promise<Entitlement[]>;
};

export type GiftCodeHarness = (platforms: readonly Platform[]) => Promise<GiftCodeWorld>;

const NOW = 1_800_000_000_000;

/** How many times each outcome came back. */
const tally = (outcomes: readonly RedeemOutcome[]): Partial<Record<RedeemOutcome, number>> => {
  const counts: Partial<Record<RedeemOutcome, number>> = {};
  for (const outcome of outcomes) counts[outcome] = (counts[outcome] ?? 0) + 1;
  return counts;
};

/** Registers the GiftCodeStore contract tests; call it inside a `describe`. */
export function giftCodeStoreContract(setup: GiftCodeHarness, timeout?: number): void {
  it(
    "five players racing for one code: one gets the copy, the other four are told it is used",
    async () => {
      const world = await setup(["web"]);
      const players = Array.from({ length: 5 }, () => world.player());
      const outcomes = await Promise.all(players.map((p) => world.store.redeem(world.hashes[0]!, p, NOW)));
      expect(tally(outcomes)).toEqual({ redeemed: 1, used: 4 });
      const copies = await Promise.all(players.map((p) => world.owned(p)));
      expect(copies.flat()).toEqual([{ platform: "web", source: "gift code" }]);
    },
    timeout,
  );

  it(
    "one player sending one code five times at once gets one copy",
    async () => {
      const world = await setup(["web"]);
      const player = world.player();
      const outcomes = await Promise.all(
        Array.from({ length: 5 }, () => world.store.redeem(world.hashes[0]!, player, NOW)),
      );
      expect(tally(outcomes)).toEqual({ redeemed: 1, alreadyYours: 4 });
      expect(await world.owned(player)).toHaveLength(1);
    },
    timeout,
  );

  it(
    "one player sending two web codes at once gets one copy, and the other code stays unused for someone else",
    async () => {
      const world = await setup(["web", "web"]);
      const player = world.player();
      const outcomes = await Promise.all(world.hashes.map((hash) => world.store.redeem(hash, player, NOW)));
      expect(tally(outcomes)).toEqual({ redeemed: 1, owned: 1 });
      expect(await world.owned(player)).toHaveLength(1);
      const left = world.hashes[outcomes.indexOf("owned")]!;
      const other = world.player();
      expect(await world.store.redeem(left, other, NOW)).toBe("redeemed");
      expect(await world.owned(other)).toHaveLength(1);
    },
    timeout,
  );

  it(
    "wrong guesses sent all at once still stop at the limit, and then a good code is refused too",
    async () => {
      const world = await setup(["web"]);
      const player = world.player();
      const guesses = Array.from({ length: WRONG_GUESS_LIMIT + 5 }, () => world.unknownHash());
      const outcomes = await Promise.all(guesses.map((hash) => world.store.redeem(hash, player, NOW)));
      expect(tally(outcomes)).toEqual({ unknown: WRONG_GUESS_LIMIT, limited: 5 });
      expect(await world.store.redeem(world.hashes[0]!, player, NOW + 1)).toBe("limited");
      expect(await world.owned(player)).toEqual([]);
    },
    timeout,
  );
}
