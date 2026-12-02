// The unmatched-receipt details migration (#801, supabase/migrations/20261108120000_unmatched_receipt_details.sql).
// The text checks always run; the rest run on the local Supabase stack, where `pnpm test:migrations` applies every
// migration to an empty database first. They prove the three new columns take what the webhook keeps, refuse
// anything else, stay empty when nothing was kept, and that no client can read them.
// Without a running local stack, one test says so and how to start it.
import { describe, expect, it } from "vitest";
import MIGRATION from "../../supabase/migrations/20261108120000_unmatched_receipt_details.sql?raw";
import { entitlementStack } from "../test/entitlementStack.ts";
import { receiptRows } from "../test/receiptRows.ts";
import { onLocalStack } from "../test/stack.ts";
import { client } from "./localStack.ts";

const NOW = 1_700_000_000_000;
const PERMISSION_DENIED = "42501";
const CHECK_VIOLATION = "23514";

describe("the unmatched-receipt details migration's text", () => {
  it("adds the amount, currency and buyer hint columns, each checked", () => {
    expect(MIGRATION).toMatch(/add column amount bigint check \(amount >= 0\)/);
    expect(MIGRATION).toMatch(/add column currency text check \(currency ~ '\^\[A-Z\]\{3\}\$'\)/);
    expect(MIGRATION).toMatch(/add column buyer_hint text check \(buyer_hint ~ '\^ctm_\[a-z0-9\]\{1,64\}\$'\)/);
  });

  it("grants no client any right", () => {
    expect(MIGRATION).not.toMatch(/\bgrant\b/i);
    expect(MIGRATION).not.toMatch(/disable row level security/i);
  });
});

await onLocalStack("unmatched-receipt details on the local Supabase stack", (keys) => {
  const stack = entitlementStack(keys);
  const receipts = receiptRows(() => stack.service);
  const row = (details: Record<string, unknown> = {}) => ({
    source: "paddle",
    receipt_ref: receipts.fresh(),
    reason: "noPlayerId",
    created_at: NOW,
    ...details,
  });
  const insert = async (values: Record<string, unknown>) =>
    (await stack.service.from("checkout_unmatched").insert(values)).error;
  const read = async (ref: unknown) =>
    (await stack.service.from("checkout_unmatched").select("*").eq("receipt_ref", ref)).data;

  it("keeps an amount, a currency and a Paddle customer id", async () => {
    const values = row({ amount: 1999, currency: "USD", buyer_hint: "ctm_01test0001" });
    expect(await insert(values)).toBeNull();
    expect(await read(values.receipt_ref)).toEqual([values]);
  });

  it("leaves them empty for a row written without them", async () => {
    const values = row();
    expect(await insert(values)).toBeNull();
    expect(await read(values.receipt_ref)).toEqual([{ ...values, amount: null, currency: null, buyer_hint: null }]);
  });

  it.each([
    ["a negative amount", { amount: -1 }],
    ["a currency in small letters", { currency: "usd" }],
    ["a currency of four letters", { currency: "USDT" }],
    ["an email as the buyer hint", { buyer_hint: "alice@example.test" }],
    ["another kind of Paddle id as the buyer hint", { buyer_hint: "add_01test0001" }],
  ])("refuses %s", async (_what, details) => {
    expect((await insert(row(details)))?.code).toBe(CHECK_VIOLATION);
  });

  it.each(["signed-out client", "signed-in user"] as const)("a %s cannot read the new columns", async (who) => {
    const caller = who === "signed-out client" ? client(keys.url, keys.anonKey) : stack.owner.db;
    const answer = await caller.from("checkout_unmatched").select("amount, currency, buyer_hint");
    expect(answer.error?.code).toBe(PERMISSION_DENIED);
  });
});
