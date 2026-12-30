// What the purchase controls need, handed down by App to whichever screen draws them (#685): the Platform's
// purchases, its sentence about them, whether this player owns the game here, and the way to sign-in. Null where the
// Platform sells nothing, and the controls are then off or left out.
import { createContext } from "react";
import type { PurchaseArrival, Purchases } from "../platform/purchases.ts";

/** What a signed-out player was doing when sign-in was needed: the sign-in page says so, and goes on with it after. */
export type SignInReason = { kind: "buy" } | { kind: "restore" } | { kind: "redeem"; code: string };

export type PurchaseDesk = {
  purchases: Purchases;
  /** Said beside the buy button: what a purchase on this platform does not unlock. */
  note: string;
  owned: boolean;
  /** A purchase just paid for that is not here yet: nothing can be bought until it is, so nobody pays twice. */
  arrival: PurchaseArrival;
  openSignIn: (reason: SignInReason) => void;
  /** The gift code typed before sign-in, filled in again where codes are taken; "" when there is none. In memory only. */
  giftCode: string;
  /** Keeps a typed gift code, or forgets it (""). */
  keepGiftCode: (code: string) => void;
};

export const PurchaseDeskContext = createContext<PurchaseDesk | null>(null);
