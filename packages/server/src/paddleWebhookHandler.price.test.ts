// Which paid orders the Paddle webhook gives a copy for by itself: only one with an item for the full game at its
// configured price, the one the checkout sells. An order for the full game at another price waits for a person, like
// one with no known player, and an order for some other product is not ours.
import { describe, expect, it } from "vitest";
import type { PaddleWebhookDeps } from "./paddleWebhookHandler.ts";
import { webhookWorld } from "./test/paddleWebhookWorld.ts";
import { CURRENCY, CUSTOMER, GRAND_TOTAL, paid, PRICE, PRODUCT, refund, TXN } from "./test/paddle.ts";

const COPY = { platform: "web", source: "paddle" };
const OTHER_PRICE = "pri_test_another_price";
const item = (price: unknown, product: string = PRODUCT) => ({
  quantity: 1,
  price: { id: price, product_id: product },
});
const order = (...items: unknown[]): string => paid({ data: { items } });

function setup(change: Partial<PaddleWebhookDeps> = {}) {
  const world = webhookWorld(change);
  return {
    ...world,
    send: async (body: string) => {
      const { status, outcome } = await world.send(body);
      return [status, outcome];
    },
    waiting: () => world.store.unmatchedFor("paddle", TXN),
    details: () => world.store.unmatchedDetailsFor("paddle", TXN),
  };
}

describe("a paid order for the full game", () => {
  it("at the configured price gives the copy", async () => {
    const t = setup();
    expect(await t.send(order(item(PRICE)))).toEqual([200, "granted"]);
    expect(await t.owned()).toEqual([COPY]);
    expect(t.waiting()).toEqual([]);
  });

  it("at any other price gives no copy and is recorded, with its details, for a person to settle", async () => {
    const t = setup();
    expect(await t.send(order(item(OTHER_PRICE)))).toEqual([200, "unmatched"]);
    expect(await t.owned()).toEqual([]);
    expect(t.waiting()).toEqual(["otherPrice"]);
    expect(t.details()).toEqual([{ amount: Number(GRAND_TOTAL), currency: CURRENCY, buyerHint: CUSTOMER }]);
    expect(t.log).toEqual([`paddle-webhook: unmatched purchase ${TXN} (otherPrice)`]);
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["empty", ""],
  ])("with a %s price id is recorded, not given", async (_what, price) => {
    const t = setup();
    expect(await t.send(order(item(price)))).toEqual([200, "unmatched"]);
    expect(await t.owned()).toEqual([]);
    expect(t.waiting()).toEqual(["otherPrice"]);
  });

  it("needs the product and the price on one and the same item", async () => {
    const t = setup();
    expect(await t.send(order(item(OTHER_PRICE), item(PRICE, "pro_test_something_else")))).toEqual([200, "unmatched"]);
    expect(await t.owned()).toEqual([]);
    expect(t.waiting()).toEqual(["otherPrice"]);
  });

  it("with several items gives the copy when one of them is at the configured price", async () => {
    const t = setup();
    expect(await t.send(order(item(OTHER_PRICE), item(PRICE)))).toEqual([200, "granted"]);
    expect(await t.owned()).toEqual([COPY]);
  });

  it("at another price is recorded for its price without looking the player up", async () => {
    const t = setup({ playerExists: () => Promise.reject(new Error("auth is down")) });
    expect(await t.send(paid({ customData: null, data: { items: [item(OTHER_PRICE)] } }))).toEqual([200, "unmatched"]);
    expect(await t.send(order(item(OTHER_PRICE)))).toEqual([200, "unmatched"]);
    expect(t.waiting()).toEqual(["otherPrice"]);
  });
});

describe("while no price is configured", () => {
  it("a paid order answers 500 and writes nothing, so Paddle sends it again", async () => {
    const t = setup({ priceId: undefined });
    expect((await t.send(paid()))[0]).toBe(500);
    expect(await t.owned()).toEqual([]);
    expect(t.waiting()).toEqual([]);
    expect(t.asked).toEqual([]);
  });

  it("a refund still goes through", async () => {
    const t = setup({ priceId: undefined, productId: undefined });
    expect(await t.send(refund())).toEqual([200, "remembered"]);
  });
});
