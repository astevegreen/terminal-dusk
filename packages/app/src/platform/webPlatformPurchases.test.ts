// The web Platform's purchases as main.tsx makes them (#685): the return from payment is read once and taken out of
// the address bar, the pay page is opened in the same tab, and the offer is told what a web purchase doesn't include.
import { describe, expect, it } from "vitest";
import { settle } from "../transport/test/remoteGame.ts";
import { platform } from "./test/webPlatform.ts";
import { WEB_PURCHASE_NOTE } from "./webPlatformPurchases.ts";

describe("the web Platform's purchases (#685)", () => {
  it("says, in a player's words with no placeholder label (#912), that a web purchase does not unlock other platforms", () => {
    expect(WEB_PURCHASE_NOTE).toBe("A purchase on the web does not unlock other platforms.");
  });

  it("offers unlock, restore and redeemCode, and opens the pay page in this tab", async () => {
    const { made, fake, assigned } = await platform("https://app.test/");
    expect(made.note).toBe(WEB_PURCHASE_NOTE);
    expect(made.purchases.redeemCode).toBeDefined();
    const url = "https://app.test/pay/?_ptxn=txn_01h8abc";
    fake.answerCall({ status: 200, body: { ok: true, url } });
    await made.purchases.unlock();
    expect(assigned).toEqual([url]);
  });

  it("reads the return from payment once, takes it out of the address bar and checks for the purchase", async () => {
    const { made, fake, replaced } = await platform("https://app.test/?purchase=done");
    expect(replaced).toEqual(["https://app.test/"]);
    const before = fake.reads().length;
    const stop = made.start();
    expect(made.getArrival()).toBe("waiting");
    await settle();
    expect(fake.reads()).toHaveLength(before + 1);
    stop();
  });

  it("leaves an ordinary address alone", async () => {
    const { made, replaced } = await platform("https://app.test/?watch=m1");
    made.start();
    expect(replaced).toEqual([]);
    expect(made.getArrival()).toBe("none");
  });
});
