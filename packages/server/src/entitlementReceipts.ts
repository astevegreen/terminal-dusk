// The port for purchases that arrive as messages from a payment provider (docs/architecture.md, Decision 5,
// "Accounts and purchases"): an entitlement is written and removed by the purchase's receipt reference, so a
// message delivered twice, late or out of order can't add a second copy or bring a refunded one back. Only the
// server uses it, with the service role. MemoryEntitlementStore and SupabaseEntitlementStore implement it.
import type { Entitlement, PlayerId } from "@terminal-dusk/host";

/**
 * `granted`: the entitlement was written. `already`: this receipt has one. `refunded`: it was refunded.
 * `chargedBack`: it is charged back, and a reversal will give this buyer the entitlement.
 */
export type GrantStatus = "granted" | "already" | "refunded" | "chargedBack";
/** `revoked`: the receipt's entitlement was removed. `remembered`: it had none; the refund is kept all the same. */
export type RevokeStatus = "revoked" | "remembered";
/** `restored`: the entitlement was written again. `remembered`: nothing was to be given back. */
export type ReversalStatus = "restored" | "remembered";
/**
 * Why a purchase was not given to a player: no id, text that is no player id, an id no account has, or the full game
 * at a price other than the configured one.
 */
export type UnmatchedReason = "noPlayerId" | "badPlayerId" | "unknownPlayer" | "otherPrice";
/**
 * What the payment provider said about an unmatched purchase (#801), so a person can tell which buyer it was: the
 * amount paid in the currency's smallest unit (cents for USD), the three-letter currency code, and the provider's own
 * customer id as the buyer hint (Paddle's `ctm_…`; never an email or name). Each is null when the message lacked it.
 */
export type UnmatchedDetails = { amount: number | null; currency: string | null; buyerHint: string | null };
export const NO_DETAILS: UnmatchedDetails = { amount: null, currency: null, buyerHint: null };

export interface EntitlementReceipts {
  /**
   * Writes the purchase's entitlement for `player`, unless the receipt already has one, was refunded or is charged
   * back.
   */
  grantReceipt(player: PlayerId, entitlement: Entitlement, receiptRef: string): Promise<GrantStatus>;
  /** Removes the receipt's entitlement and refuses any later grant of it. */
  revokeReceipt(source: string, receiptRef: string): Promise<RevokeStatus>;
  /**
   * Records a chargeback of the receipt, made at `at` (milliseconds since 1970). Unless a reversal is as new, the
   * entitlement is removed and its buyer kept for the reversal.
   */
  chargeBackReceipt(source: string, receiptRef: string, at: number): Promise<RevokeStatus>;
  /**
   * Records that a chargeback of the receipt was reversed at `at`. Unless a chargeback is newer or the receipt was
   * refunded, the kept buyer gets the entitlement again.
   */
  reverseChargeback(source: string, receiptRef: string, at: number): Promise<ReversalStatus>;
  /**
   * Keeps a purchase that was given to no player, with what the provider said about it, so a person can settle it;
   * the first record stays. Leaving out `details` records none.
   */
  recordUnmatched(
    source: string,
    receiptRef: string,
    reason: UnmatchedReason,
    details?: UnmatchedDetails,
  ): Promise<void>;
}
