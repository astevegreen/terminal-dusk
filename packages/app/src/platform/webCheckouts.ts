// The checkouts this browser opened (#685), so a reload or a second tab still knows of a payment the server has not
// told of yet, and nobody pays twice. Each is noted for the player who opened it as they leave for the pay page, and
// marked paid when the pay page comes back with the same transaction. One that was opened and never paid says nothing.
// It grants nothing: what a player owns is the server's to say.
import { isObject } from "../online/lobbyHttp.ts";
import type { KeyValueStore } from "./storage.ts";

export const CHECKOUTS_KEY = "terminal-dusk.checkouts";
/** How long a payment is remembered while its purchase does not arrive. */
export const PAID_FOR_MS = 24 * 60 * 60 * 1000;
/** How many unpaid checkouts are kept, the newest. */
const UNPAID_KEPT = 10;

const TRANSACTION = /^txn_[A-Za-z0-9]+$/;
/** True for words in the shape of a Paddle transaction's id. */
export const isTransaction = (words: unknown): words is string => typeof words === "string" && TRANSACTION.test(words);

type Checkout = Readonly<{ transaction: string; player: string; paidAt: number | null }>;

/** What was kept, whatever is no checkout left out. */
function parse(raw: string | null): Checkout[] {
  let kept: unknown;
  try {
    kept = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(kept)) return [];
  return kept.flatMap((entry: unknown) => {
    if (!isObject(entry)) return [];
    const { transaction, player, paidAt } = entry;
    if (!isTransaction(transaction) || typeof player !== "string" || player === "") return [];
    if (paidAt !== null && !(typeof paidAt === "number" && Number.isSafeInteger(paidAt))) return [];
    return [{ transaction, player, paidAt }];
  });
}

export type Checkouts = {
  /** The player leaves for the pay page with this transaction. */
  opened(transaction: string, player: string): Promise<void>;
  /** The pay page came back from this transaction: whose it was, or null when this browser never opened it. */
  paid(transaction: string): Promise<string | null>;
  /** Until when the player's payment is remembered; null when there is none. */
  paidUntil(player: string): Promise<number | null>;
  /** The player's purchase is there: their payments are forgotten. */
  arrived(player: string): Promise<void>;
};

/** Over a store that can't be read or written, nothing is remembered. */
export function createCheckouts({ store, now }: Readonly<{ store: KeyValueStore; now: () => number }>): Checkouts {
  /** A payment still remembered. One from a clock set back by more than a day is as old. */
  const fresh = (paidAt: number): boolean => Math.abs(now() - paidAt) < PAID_FOR_MS;

  const read = async (): Promise<Checkout[]> => {
    try {
      const all = parse(await store.get(CHECKOUTS_KEY));
      return all.filter(({ paidAt }) => paidAt === null || fresh(paidAt));
    } catch {
      return [];
    }
  };
  const write = async (all: readonly Checkout[]): Promise<void> => {
    const unpaid = all.filter(({ paidAt }) => paidAt === null).slice(-UNPAID_KEPT);
    const kept = all.filter((checkout) => checkout.paidAt !== null || unpaid.includes(checkout));
    try {
      if (kept.length === 0) await store.remove(CHECKOUTS_KEY);
      else await store.set(CHECKOUTS_KEY, JSON.stringify(kept));
    } catch {
      // Not kept: the app then knows of a payment until it is closed or loaded again, and no longer.
    }
  };

  return {
    async opened(transaction, player) {
      const others = (await read()).filter((checkout) => checkout.transaction !== transaction);
      await write([...others, { transaction, player, paidAt: null }]);
    },
    async paid(transaction) {
      const all = await read();
      const mine = all.find((checkout) => checkout.transaction === transaction);
      if (mine === undefined) return null;
      if (mine.paidAt === null)
        await write(all.map((checkout) => (checkout === mine ? { ...mine, paidAt: now() } : checkout)));
      return mine.player;
    },
    async paidUntil(player) {
      const times = (await read()).flatMap((c) => (c.player === player && c.paidAt !== null ? [c.paidAt] : []));
      return times.length === 0 ? null : Math.max(...times) + PAID_FOR_MS;
    },
    async arrived(player) {
      const all = await read();
      const left = all.filter((checkout) => checkout.player !== player || checkout.paidAt === null);
      if (left.length < all.length) await write(left);
    },
  };
}
