// @vitest-environment happy-dom
// Coming back from the payment page (#685): until the purchase reaches the account the app says the payment went
// through and must not be made again, and nothing on any screen can be bought. The whole app on a fake server.
import { act } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { CHECKING } from "../entitlements/EntitlementNotice.tsx";
import { fakeEntitlements } from "../entitlements/test/fakeEntitlements.ts";
import { OFFER_BUTTON } from "../home/HomeScreen.tsx";
import { OnlineScreen } from "../lazyScreens.tsx";
import { STORED } from "../online/test/signInRig.ts";
import { RETURN_DELAYS } from "../platform/webPurchaseReturn.ts";
import { preloadOnly } from "../test/preloadOnly.ts";
import { settle } from "../test/screen.ts";
import { ARRIVAL, NOTHING_TO_RESTORE, NOT_HERE_YET, OFFER_BUY, OWNED } from "./purchaseText.ts";
import { OWNS, purchaseScreen } from "./test/purchaseScreen.tsx";

beforeAll(() => preloadOnly(OnlineScreen));

const { screen, button, press, mount } = purchaseScreen();
const back = { search: "?purchase=done" };

/** Lets every further look for the purchase find nothing. */
async function lookInVain(timers: Awaited<ReturnType<typeof mount>>["timers"]): Promise<void> {
  for (let i = 0; i < RETURN_DELAYS.length; i++) {
    await act(async () => timers.fire());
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
    await act(async () => timers.fire());
    expect(screen.textContent).not.toContain(CHECKING);
    await act(async () => release());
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
