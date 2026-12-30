// Coming back from the payment page (#685, Decision (architect) on the issue). The purchase reaches the server through
// Paddle's webhook, which may be a few seconds late, so the entitlements are read again at once and then a few more
// times, longer apart. The address only says "look": it grants nothing.
//
// The payment is its player's, and is remembered in the browser (webCheckouts.ts), so it is looked for again after a
// reload and in another tab. A return whose checkout this browser does not know (an address someone typed or shared, or
// a browser that keeps nothing) counts for this page load only, and for the first player signed in during it.
import type { EntitlementSession } from "../entitlements/session.ts";
import type { SignIn } from "../online/signIn.ts";
import type { Timers } from "../online/timers.ts";
import type { PurchaseArrival } from "./purchases.ts";
import { isTransaction } from "./webCheckouts.ts";
import type { Checkouts } from "./webCheckouts.ts";

/** The waits between the reads that follow the first, in milliseconds. */
export const RETURN_DELAYS = [2000, 4000, 8000, 16000, 30000] as const;

const PARAMETER = "purchase";
const TRANSACTION = "txn";

/** The query the payment page comes back with once `transaction` is paid (pay/payPage.ts). */
export const purchaseReturn = (transaction: string): string =>
  `?${new URLSearchParams({ [PARAMETER]: "done", [TRANSACTION]: transaction })}`;

/** True for the address the payment page comes back to. */
export const purchaseReturned = (search: string): boolean => new URLSearchParams(search).get(PARAMETER) === "done";

/** The transaction that address names, or null. */
export function returnedTransaction(search: string): string | null {
  const transaction = new URLSearchParams(search).get(TRANSACTION);
  return isTransaction(transaction) ? transaction : null;
}

/** The address without those marks, so a reload or a shared link does not come back again. */
export function withoutPurchaseReturn(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(PARAMETER);
  url.searchParams.delete(TRANSACTION);
  return url.href;
}

type Setup = Readonly<{
  returned: boolean;
  /** The transaction the return named. */
  transaction: string | null;
  checkouts: Checkouts;
  signIn: Pick<SignIn, "getSnapshot" | "subscribe">;
  entitlements: EntitlementSession;
  timers: Timers;
  now: () => number;
}>;

export function createPurchaseReturn(setup: Setup) {
  const { returned, transaction, checkouts, signIn, entitlements, timers, now } = setup;
  const listeners = new Set<() => void>();
  let arrival: PurchaseArrival = "none";
  /** This page load's own return, until its purchase is found. `payer` is null while nobody can say whose it is. */
  let back: { payer: string | null } | null = returned ? { payer: null } : null;
  /** Whose checkout the return was, asked once. */
  let payer: Promise<string | null> | undefined;
  /** The number of the newest watch; whatever an older one still waits for is dropped. */
  let newest = 0;
  let waiting: unknown = null;

  const publish = (next: PurchaseArrival): void => {
    if (next === arrival) return;
    arrival = next;
    for (const listener of listeners) listener();
  };
  /** The player signed in, null for nobody, undefined while the stored sign-in is still being read. */
  const player = (): string | null | undefined => {
    const snapshot = signIn.getSnapshot();
    if (snapshot.kind === "loading") return undefined;
    return snapshot.kind === "signedIn" ? snapshot.userId : null;
  };
  const owns = (): boolean => entitlements.getSnapshot().owned.some((row) => row.platform === "web");

  /** Ends the watch that runs, and gives the next one its number. */
  const next = (): number => {
    if (waiting !== null) timers.clearTimer(waiting);
    waiting = null;
    return ++newest;
  };
  const later = (run: () => void, ms: number): void => {
    waiting = timers.setTimer(() => {
      waiting = null;
      run();
    }, ms);
  };

  /** A read from anywhere counts, also one after the last try (Restore). */
  const seen = (): void => {
    const who = player();
    if (arrival === "none" || !who || !owns()) return;
    next();
    if (back?.payer === who) back = null;
    void checkouts.arrived(who);
    publish("none");
  };

  /** Looks for the purchase; `until` is when a remembered payment is given up, null for one that is not remembered. */
  const look = async (mine: number, tries: number, until: number | null): Promise<void> => {
    await entitlements.reload();
    if (mine !== newest) return;
    const delay = RETURN_DELAYS[tries];
    if (delay !== undefined) return later(() => void look(mine, tries + 1, until), delay);
    publish("late");
    if (until === null) return;
    later(
      () => {
        if (back?.payer === player()) back = null;
        void follow();
      },
      Math.max(0, until - now()),
    );
  };

  /** Takes up who is signed in now: only their own payment is said, and with nobody signed in this page load's. */
  const follow = async (): Promise<void> => {
    const mine = next();
    const who = player();
    if (back && back.payer === null && who) back.payer = who;
    const here = back !== null && (!who || back.payer === who);
    publish(here ? "waiting" : "none");
    if (who === undefined) return;
    const until = who === null ? null : await checkouts.paidUntil(who);
    if (mine !== newest || (!here && until === null)) return;
    publish("waiting");
    seen();
    if (mine === newest) void look(mine, 0, until);
  };

  const start = (): (() => void) => {
    let stopped = false;
    let followed: string | null | undefined;
    const changed = (): void => {
      if (player() === followed) return;
      followed = player();
      void follow();
    };
    let stopFollowing = (): void => {};
    const unsubscribe = entitlements.subscribe(seen);
    if (back) publish("waiting");
    payer ??= transaction === null ? Promise.resolve(null) : checkouts.paid(transaction);
    void payer.then((whose) => {
      if (stopped) return;
      if (back) back.payer ??= whose;
      stopFollowing = signIn.subscribe(changed);
      changed();
    });
    return () => {
      stopped = true;
      next();
      stopFollowing();
      unsubscribe();
    };
  };

  return {
    start,
    /** Whether a payment of the player signed in is on its way, one made in another tab since this one opened too. */
    async arriving(): Promise<boolean> {
      if (arrival !== "none") return true;
      const who = player();
      if (!who || (await checkouts.paidUntil(who)) === null) return false;
      void follow();
      return true;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getArrival: (): PurchaseArrival => arrival,
  };
}
