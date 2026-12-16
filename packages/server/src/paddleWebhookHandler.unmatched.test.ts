// What the Paddle webhook keeps about a paid order it could not tie to a player (#801): the amount in the currency's
// smallest unit, the currency and Paddle's customer id as the buyer hint, so the owner can tell which buyer it was.
// A detail that is missing or not what Paddle sends is kept as nothing, and never stops the receipt being recorded.
import { describe, expect, it } from "vitest";
import { NO_DETAILS } from "./entitlementReceipts.ts";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { handlePaddleWebhook } from "./paddleWebhookHandler.ts";
import {
  CURRENCY,
  CUSTOMER,
  GRAND_TOTAL,
  paid,
  PLAYER,
  PRICE,
  PRODUCT,
  SECRET,
  SIGNED_AT_MS,
  signed,
  TXN,
} from "./test/paddle.ts";

const STRANGER = "00000000-0000-4000-8000-0000000000ff";

function setup() {
  const store = new MemoryEntitlementStore();
  const log: string[] = [];
  const deps = {
    secret: SECRET,
    productId: PRODUCT,
    priceId: PRICE,
    now: () => SIGNED_AT_MS,
    receipts: store,
    playerExists: async (id: string) => id === PLAYER,
    log: (line: string) => log.push(line),
  };
  const send = async (body: string) => (await handlePaddleWebhook(deps, await signed(body))).status;
  return { store, log, send };
}

describe("an unmatched paid order keeps its amount, currency and buyer hint", () => {
  it("stores the amount in cents, the currency and Paddle's customer id from the webhook", async () => {
    const t = setup();
    expect(await t.send(paid({ customData: null }))).toBe(200);
    expect(t.store.unmatchedDetailsFor("paddle", TXN)).toEqual([
      { amount: Number(GRAND_TOTAL), currency: CURRENCY, buyerHint: CUSTOMER },
    ]);
  });

  it("keeps the log line free of the amount and the customer", async () => {
    const t = setup();
    await t.send(paid({ customData: { player_id: STRANGER } }));
    expect(t.log).toEqual([`paddle-webhook: unmatched purchase ${TXN} (unknownPlayer)`]);
  });

  const GOOD = { amount: Number(GRAND_TOTAL), currency: CURRENCY, buyerHint: CUSTOMER };
  const noAmount = { ...GOOD, amount: null };
  const noCurrency = { ...GOOD, currency: null };
  const noHint = { ...GOOD, buyerHint: null };

  it.each([
    ["no details at all", { details: undefined, currency_code: undefined, customer_id: undefined }, NO_DETAILS],
    ["details that are not an object", { details: "1999", currency_code: 7, customer_id: null }, NO_DETAILS],
    ["a total that is a number, not Paddle's text", { details: { totals: { grand_total: 1999 } } }, noAmount],
    ["a total with decimals", { details: { totals: { grand_total: "19.99" } } }, noAmount],
    ["a negative total", { details: { totals: { grand_total: "-1999" } } }, noAmount],
    ["a total too long to be exact", { details: { totals: { grand_total: "1".repeat(16) } } }, noAmount],
    ["a currency in small letters", { currency_code: "usd" }, noCurrency],
    ["a currency of four letters", { currency_code: "USDT" }, noCurrency],
    ["a customer that is an email", { customer_id: "alice@example.test" }, noHint],
    ["a customer id of another kind", { customer_id: "add_01test0001" }, noHint],
  ])("records the receipt all the same, keeping nothing of %s", async (_what, data, kept) => {
    const t = setup();
    expect(await t.send(paid({ customData: null, data }))).toBe(200);
    expect(t.store.unmatchedFor("paddle", TXN)).toEqual(["noPlayerId"]);
    expect(t.store.unmatchedDetailsFor("paddle", TXN)).toEqual([kept]);
  });

  it("keeps a free order's zero amount", async () => {
    const t = setup();
    await t.send(paid({ customData: null, data: { details: { totals: { grand_total: "0" } } } }));
    expect(t.store.unmatchedDetailsFor("paddle", TXN)).toEqual([
      { amount: 0, currency: CURRENCY, buyerHint: CUSTOMER },
    ]);
  });
});
