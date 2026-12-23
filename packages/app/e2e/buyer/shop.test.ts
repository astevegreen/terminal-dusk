// The buyer page's stand-in server (shop.ts): what it answers before and after a purchase, a gift code or a payment
// whose confirmation is still on its way, in the real functions' shapes.
import { describe, expect, it } from "vitest";
import { GIFT_CODE, SHOP_KEY, shopFetch } from "./shop.ts";

const ORIGIN = "http://localhost:5000";
const HOST = "https://buyer.test.invalid";

function rig(record?: { at: number; source: string }) {
  const kept = new Map<string, string>();
  if (record) kept.set(SHOP_KEY, JSON.stringify(record));
  const clock = { now: 1000 };
  const send = shopFetch({
    store: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) },
    now: () => clock.now,
    origin: ORIGIN,
  });
  const call = async (path: string, body: unknown = {}) => {
    const reply = await send(`${HOST}${path}`, { method: "POST", headers: {}, body: JSON.stringify(body) });
    return { status: reply.status, body: await reply.json() };
  };
  return {
    clock,
    owned: async () => (await call("/rest/v1/entitlement?select=platform,source")).body,
    checkout: () => call("/functions/v1/checkout"),
    redeem: (code: string) => call("/functions/v1/redeem", { code }),
    call,
  };
}

const refusal = (code: string) => ({ ok: false, error: { code } });

describe("the buyer page's stand-in server", () => {
  it("starts with nothing owned and sends the buyer to the app's own pay page", async () => {
    const shop = rig();
    expect(await shop.owned()).toEqual([]);
    expect(await shop.checkout()).toEqual({
      status: 200,
      body: { ok: true, url: `${ORIGIN}/pay/?_ptxn=txn_test1` },
    });
  });

  it("shows a payment only once its confirmation has arrived, then refuses a second checkout", async () => {
    const shop = rig({ at: 5000, source: "paid" });
    expect(await shop.owned()).toEqual([]);
    shop.clock.now = 5000;
    expect(await shop.owned()).toEqual([{ platform: "web", source: "paid" }]);
    expect(await shop.checkout()).toMatchObject({ status: 409, body: refusal("alreadyOwned") });
  });

  it("takes the gift code however it is typed, once, and keeps the game owned", async () => {
    const shop = rig();
    expect(await shop.redeem(` ${GIFT_CODE.toLowerCase().replaceAll("-", " ")} `)).toMatchObject({
      status: 200,
      body: { ok: true, status: "redeemed" },
    });
    expect(await shop.owned()).toEqual([{ platform: "web", source: "gift" }]);
    expect(await shop.redeem(GIFT_CODE)).toMatchObject({ status: 200, body: { ok: true, status: "alreadyYours" } });
  });

  it("refuses words that are no code, a code nobody made, and a code from someone who already paid", async () => {
    const shop = rig();
    expect(await shop.redeem("hello")).toMatchObject({ status: 400, body: refusal("illegalAnswer") });
    expect(await shop.redeem("ABCDE-FGHJK-MNPQR-STUVW")).toMatchObject({ status: 404, body: refusal("unknownCode") });
    expect(await shop.owned()).toEqual([]);
    expect(await rig({ at: 0, source: "paid" }).redeem(GIFT_CODE)).toMatchObject({
      status: 409,
      body: refusal("alreadyOwned"),
    });
  });

  it("answers other tables with no rows and has no network for anything else", async () => {
    const shop = rig({ at: 0, source: "paid" });
    expect((await shop.call("/rest/v1/match")).body).toEqual([]);
    await expect(shop.call("/functions/v1/submit")).rejects.toThrow(/no network/);
  });
});
