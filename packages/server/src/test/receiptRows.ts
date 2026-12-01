// Receipt references for the stack tests (#683), and the clean-up of every row they leave in the four tables a
// receipt can touch. Call `receiptRows` inside `onLocalStack`, so its `afterAll` is registered with the tests.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll } from "vitest";
import type { UnmatchedDetails, UnmatchedReason } from "../entitlementReceipts.ts";
import { freshId } from "../migrations/localStack.ts";

const TABLES = ["entitlement", "entitlement_refund", "entitlement_chargeback", "checkout_unmatched"] as const;

export function receiptRows(service: () => SupabaseClient) {
  const used: string[] = [];

  afterAll(async () => {
    if (used.length === 0) return;
    await Promise.all(TABLES.map((table) => service().from(table).delete().in("receipt_ref", used)));
  }, 60_000);

  return {
    /** A receipt reference no run has used, kept for clean-up. */
    fresh(): string {
      const ref = `test-receipt-${freshId()}`;
      used.push(ref);
      return ref;
    },
    /** The reasons recorded for an unmatched receipt. */
    async unmatched(source: string, receiptRef: string): Promise<UnmatchedReason[]> {
      const { data, error } = await service()
        .from("checkout_unmatched")
        .select("reason")
        .eq("source", source)
        .eq("receipt_ref", receiptRef);
      if (error) throw new Error(`reading checkout_unmatched failed with ${error.code}`);
      return (data as { reason: UnmatchedReason }[]).map((row) => row.reason);
    },
    /** The amount, currency and buyer hint recorded for an unmatched receipt. */
    async unmatchedDetails(source: string, receiptRef: string): Promise<UnmatchedDetails[]> {
      const { data, error } = await service()
        .from("checkout_unmatched")
        .select("amount, currency, buyer_hint")
        .eq("source", source)
        .eq("receipt_ref", receiptRef);
      if (error) throw new Error(`reading checkout_unmatched failed with ${error.code}`);
      type Row = { amount: number | null; currency: string | null; buyer_hint: string | null };
      return (data as Row[]).map((row) => ({ amount: row.amount, currency: row.currency, buyerHint: row.buyer_hint }));
    },
  };
}
