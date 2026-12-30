// @vitest-environment happy-dom
// Coming back from the payment page (#685): until the purchase reaches the account the app says the payment went
// through and must not be made again, and nothing on any screen can be bought. The whole app on a fake server.
import { beforeAll, describe, expect, it } from "vitest";
import { CHECKING } from "../entitlements/EntitlementNotice.tsx";
import { fakeEntitlements } from "../entitlements/test/fakeEntitlements.ts";
import { OFFER_BUTTON } from "../home/HomeScreen.tsx";
import { OnlineScreen, SettingsScreen, SignInToBuy } from "../lazyScreens.tsx";
import { STORED } from "../online/test/signInRig.ts";
import { RETURN_DELAYS } from "../platform/webPurchaseReturn.ts";
import { preloadOnly } from "../test/preloadOnly.ts";
import { acted, settle } from "../test/screen.ts";
import { ARRIVAL, NOTHING_TO_RESTORE, NOT_HERE_YET, OFFER_BUY, OWNED, SIGN_IN } from "./purchaseText.ts";
import { CHECKOUT, OWNS, PAID, START, purchaseScreen } from "./test/purchaseScreen.tsx";

beforeAll(() => preloadOnly(OnlineScreen, SettingsScreen, SignInToBuy));

const { screen, button, press, mount, reachOffer, signInHere } = purchaseScreen();
const back = { search: "?purchase=done" };

/** Lets every further look for the purchase find nothing. */
async function lookInVain(timers: Awaited<ReturnType<typeof mount>>["timers"]): Promise<void> {
  for (let i = 0; i < RETURN_DELAYS.length; i++) {
    await acted(() => timers.fire());
    await settle();
  }
}

describe("coming back from the payment page (#685)", () => {
  it("says the payment went through and is not to be made again, while the purchase is on its way and when late", async () => {
    for (const words of Object.values(ARRIVAL)) {
      expect(words).toContain("Your payment went through");
      expect(words).toContain("don't pay again");
    }
    const { fake, timers } = await mount(back);
    expect(screen.textContent).toContain(ARRIVAL.waiting);
    await lookInVain(timers);
    expect(screen.textContent).toContain(ARRIVAL.late);
    expect(screen.textContent).not.toMatch(/placeholder/i);
    fake.answerNext(OWNS);
    await press("Restore purchase");
    expect(screen.textContent).not.toContain(ARRIVAL.late);
  });

  it("says nothing once the purchase is there", async () => {
    const fake = fakeEntitlements({ [STORED.refreshToken]: STORED.userId });
    fake.answerNext(OWNS);
    fake.answerNext(OWNS);
    await mount({ ...back, fake });
    expect(screen.textContent).not.toContain("Your payment went through");
  });

  it("does not offer the Full Game on the home menu until then, nor say it is checking on top", async () => {
    const { fake, timers } = await mount(back);
    expect(button(OFFER_BUTTON)).toBeUndefined();
    const release = fake.hold();
    await acted(() => timers.fire());
    expect(screen.textContent).not.toContain(CHECKING);
    await acted(release);
    await settle();
    await lookInVain(timers);
    expect(screen.textContent).toContain(ARRIVAL.late);
    expect(button(OFFER_BUTTON)).toBeUndefined();
  });

  it("keeps the account area's buy button off, with the reason, until the purchase is there", async () => {
    const { fake } = await mount(back);
    await press("Play online");
    expect(button(OFFER_BUY)!.disabled).toBe(true);
    expect(screen.textContent).toContain(ARRIVAL.waiting);
    await press("Restore purchase");
    expect(screen.textContent).toContain(NOT_HERE_YET);
    expect(screen.textContent).not.toContain(NOTHING_TO_RESTORE);
    expect(button(OFFER_BUY)!.disabled).toBe(true);
    fake.answerNext(OWNS);
    await press("Restore purchase");
    expect(screen.textContent).toContain(OWNED);
    expect(button(OFFER_BUY)).toBeUndefined();
    expect(screen.textContent).not.toContain(ARRIVAL.waiting);
  });
});

describe("the payment remembered in this browser, for the player who paid", () => {
  const forSale = (): boolean => button(OFFER_BUTTON) !== undefined;
  /** The player buys on this browser and goes to the payment page. */
  async function goToPay() {
    const rig = await mount();
    await reachOffer();
    rig.fake.answerCall({ status: 200, body: { ok: true, url: CHECKOUT } });
    await press(OFFER_BUY);
    expect(rig.opened).toEqual([CHECKOUT]);
    return rig.store;
  }
  /** They pay, and come back. */
  async function payAndReturn() {
    const store = await goToPay();
    return mount({ store, search: PAID });
  }

  it("still says so and sells nothing after a reload while the purchase is on its way, or is late", async () => {
    const { store } = await payAndReturn();
    const { timers } = await mount({ store });
    expect(screen.textContent).toContain(ARRIVAL.waiting);
    expect(forSale()).toBe(false);
    await lookInVain(timers);
    expect(screen.textContent).toContain(ARRIVAL.late);
    await mount({ store });
    expect(screen.textContent).toContain("Your payment went through");
    expect(forSale()).toBe(false);
  });

  it("sells it again to a player who went to pay and did not", async () => {
    const store = await goToPay();
    await mount({ store });
    expect(screen.textContent).not.toContain("Your payment went through");
    expect(forSale()).toBe(true);
    // Not even with an address someone typed or shared, once that page is gone.
    await mount({ store, search: "?purchase=done" });
    await mount({ store });
    expect(screen.textContent).not.toContain("Your payment went through");
    expect(forSale()).toBe(true);
  });

  it("forgets the payment after a day", async () => {
    const { store } = await payAndReturn();
    const day = 24 * 60 * 60 * 1000;
    await mount({ store, now: START + day - 1 });
    expect(forSale()).toBe(false);
    await mount({ store, now: START + day });
    expect(screen.textContent).not.toContain("Your payment went through");
    expect(forSale()).toBe(true);
  });

  it("says nothing of it to another player, who can buy, and says it again to the one who paid", async () => {
    const { store } = await payAndReturn();
    await press("Settings");
    await press("Sign out");
    await press("Back");
    expect(screen.textContent).toContain(ARRIVAL.waiting);
    await press("Play online");
    await signInHere();
    expect(screen.textContent).not.toContain("Your payment went through");
    expect(button(OFFER_BUY)!.disabled).toBe(false);
    await mount({ store, signedIn: false });
    expect(forSale()).toBe(true);
    await mount({ store });
    expect(screen.textContent).toContain(ARRIVAL.waiting);
    expect(forSale()).toBe(false);
  });

  it("takes a player who signed out after paying from Restore purchase to sign-in", async () => {
    const { timers } = await mount({ signedIn: false, search: PAID });
    await lookInVain(timers);
    await press("Restore purchase");
    expect(screen.querySelector("h1")!.textContent).toBe(SIGN_IN.restore.title);
    expect(screen.textContent).toContain(SIGN_IN.restore.note);
  });
});
