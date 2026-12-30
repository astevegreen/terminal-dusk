// A payment remembered in the browser until its purchase arrives (#685): over a reload and a second tab, for the player
// who paid only, and never for a checkout left unpaid or an address someone typed. The web Platform's purchases as
// main.tsx makes them, several openings of the app sharing one store.
import { describe, expect, it } from "vitest";
import { WEB_ROW } from "../entitlements/test/fakeEntitlements.ts";
import { settle } from "../transport/test/remoteGame.ts";
import { memoryStore } from "./storage.ts";
import type { KeyValueStore } from "./storage.ts";
import { platform } from "./test/webPlatform.ts";
import { PAID_FOR_MS } from "./webCheckouts.ts";
import { RETURN_DELAYS } from "./webPurchaseReturn.ts";

const HOME = "https://app.test/";
const PAY = `${HOME}pay/?_ptxn=txn_01h8abc`;
const PAID = `${HOME}?purchase=done&txn=txn_01h8abc`;
const checkout = { status: 200, body: { ok: true, url: PAY } };

const brokenStore = (how: "rejects" | "keeps nothing"): KeyValueStore => {
  const call = () => (how === "rejects" ? Promise.reject(new Error("blocked")) : Promise.resolve());
  return { get: () => call().then(() => null), set: call, remove: call };
};

/** An opening of the app, started. */
async function opened(href: string, store: KeyValueStore) {
  const tab = await platform(href, store);
  tab.made.start();
  await settle();
  return tab;
}
/** A tab whose player goes to the pay page. */
async function leaveToPay(store: KeyValueStore): Promise<void> {
  const tab = await opened(HOME, store);
  tab.fake.answerCall(checkout);
  expect(await tab.made.purchases.unlock()).toEqual({ status: "opened" });
  expect(tab.assigned).toEqual([PAY]);
}

describe("a payment remembered in the browser (#685)", () => {
  it("stops a second tab, opened before the payment, from paying again", async () => {
    const store = memoryStore();
    const second = await opened(HOME, store);
    await leaveToPay(store);
    await opened(PAID, store);
    expect(second.made.getArrival()).toBe("none");
    expect(await second.made.purchases.unlock()).toEqual({ status: "arriving" });
    await settle();
    expect(second.fake.calls()).toEqual([]);
    expect(second.assigned).toEqual([]);
    expect(second.made.getArrival()).toBe("waiting");
  });

  it("is forgotten once the purchase arrives, so a refunded player can buy again", async () => {
    const store = memoryStore();
    await leaveToPay(store);
    const back = await opened(PAID, store);
    back.fake.answerNext({ status: 200, body: [WEB_ROW] });
    await back.entitlements.reload();
    expect(back.made.getArrival()).toBe("none");
    await settle();
    expect((await opened(HOME, store)).made.getArrival()).toBe("none");
  });

  it("is given up after a day, in an app left open too", async () => {
    const store = memoryStore();
    await leaveToPay(store);
    const { made, timers, clock } = await opened(PAID, store);
    for (let i = 0; i < RETURN_DELAYS.length; i++) {
      timers.fire();
      await settle();
    }
    expect(made.getArrival()).toBe("late");
    expect(timers.waiting()).toEqual([PAID_FOR_MS]);
    clock.now += PAID_FOR_MS;
    timers.fire();
    await settle();
    expect(made.getArrival()).toBe("none");
  });

  it.each(["?purchase=done", "?purchase=done&txn=txn_other"])(
    "does not take the address %s as the payment of a checkout left unpaid",
    async (query) => {
      const store = memoryStore();
      await leaveToPay(store);
      expect((await opened(HOME + query, store)).made.getArrival()).toBe("waiting");
      const reloaded = await opened(HOME, store);
      expect(reloaded.made.getArrival()).toBe("none");
      reloaded.fake.answerCall(checkout);
      expect(await reloaded.made.purchases.unlock()).toEqual({ status: "opened" });
    },
  );

  it("belongs to the player who paid: another one signed in meanwhile can buy", async () => {
    const store = memoryStore();
    await leaveToPay(store);
    const { made, signIn, fake, assigned } = await opened(PAID, store);
    await signIn.signOut();
    expect(made.getArrival()).toBe("waiting");
    await signIn.sendCode("ana@example.com");
    await signIn.enterCode("123456");
    await settle();
    expect(made.getArrival()).toBe("none");
    fake.answerCall(checkout);
    expect(await made.purchases.unlock()).toEqual({ status: "opened" });
    expect(assigned).toEqual([PAY]);
  });

  it.each(["rejects", "keeps nothing"] as const)("is known for one page load over a store that %s", async (how) => {
    const store = brokenStore(how);
    await leaveToPay(store);
    const back = await opened(PAID, store);
    expect(back.made.getArrival()).toBe("waiting");
    expect(await back.made.purchases.unlock()).toEqual({ status: "arriving" });
    expect((await opened(HOME, store)).made.getArrival()).toBe("none");
  });
});
