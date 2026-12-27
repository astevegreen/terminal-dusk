// Whether the player owns the Full Game (#647, #686), from the copies ./session.ts reads. It opens no game against the
// AI, which are all free (owner, 27 Dec 2026): it decides whether the home menu offers the purchase.
import { ownsFullGame } from "@terminal-dusk/host/entitlement";
import type { Entitlement, Platform } from "@terminal-dusk/host";

/** The player's owned copies and the platform they are checked against; they travel together (Decision 7). */
export type OwnedEntitlements = { owned: Entitlement[]; platform: Platform };

/** Whether one of `entitlements` is for its platform; false when they are left out. */
export const ownsGame = (entitlements?: OwnedEntitlements): boolean =>
  entitlements !== undefined && ownsFullGame(entitlements.owned, entitlements.platform);
