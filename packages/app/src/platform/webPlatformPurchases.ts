// The web Platform's `purchases` as the web app's start makes them (#685): checkout in this tab, and the return from
// the payment page, read once and taken out of the address bar and remembered in the browser's store. Only the web build calls this; a store shell hands the
// app its own factory, or none (docs/architecture.md, Decision 7: no web checkout on iOS).
import type { Timers } from "../online/timers.ts";
import type { PurchasesFactory } from "./purchases.ts";
import type { KeyValueStore } from "./storage.ts";
import { createCheckouts } from "./webCheckouts.ts";
import {
  createPurchaseReturn,
  purchaseReturned,
  returnedTransaction,
  withoutPurchaseReturn,
} from "./webPurchaseReturn.ts";
import { createWebPurchases } from "./webPurchases.ts";

/** Said wherever the Full Game is sold on the web, the Full Game offer included, so in a player's words (#912). */
export const WEB_PURCHASE_NOTE = "A purchase on the web does not unlock other platforms.";

/** The parts of the browser window the web purchases use. */
export type PurchaseWindow = {
  location: Pick<Location, "href" | "origin" | "assign">;
  history: Pick<History, "replaceState" | "state">;
};

/** Where a payment is remembered until its purchase arrives, and the time. */
export type PurchaseMemory = { store: KeyValueStore; now: () => number };

export function webPlatformPurchases(
  { location, history }: PurchaseWindow,
  timers: Timers,
  memory: PurchaseMemory,
): PurchasesFactory {
  const { search } = new URL(location.href);
  const returned = purchaseReturned(search);
  const transaction = returned ? returnedTransaction(search) : null;
  const checkouts = createCheckouts(memory);
  if (returned) history.replaceState(history.state, "", withoutPurchaseReturn(location.href));
  return (account) => {
    const arrival = createPurchaseReturn({
      returned,
      transaction,
      checkouts,
      signIn: account.signIn,
      entitlements: account.entitlements,
      timers,
      now: memory.now,
    });
    return {
      purchases: createWebPurchases({
        ...account,
        navigate: (url) => location.assign(url),
        origin: location.origin,
        arriving: arrival.arriving,
        leaving: async (opened) => {
          const player = account.signIn.getSnapshot();
          if (player.kind === "signedIn") await checkouts.opened(opened, player.userId);
        },
      }),
      note: WEB_PURCHASE_NOTE,
      start: arrival.start,
      subscribe: arrival.subscribe,
      getArrival: arrival.getArrival,
    };
  };
}
