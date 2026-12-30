// @vitest-environment happy-dom
// The web purchases on screen (#685): the Full Game offer's buy button, and Restore purchase and Redeem a gift code on
// the offer and in the account area. The whole app on a fake server (test/purchaseScreen.tsx).
import { act } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { fakeEntitlements } from "../entitlements/test/fakeEntitlements.ts";
import { OFFER_BUY, OFFER_TEXT } from "../home/FullGameOffer.tsx";
import { OFFER_BUTTON } from "../home/HomeScreen.tsx";
import { OnlineScreen, SettingsScreen, SignInToBuy } from "../lazyScreens.tsx";
import { STORED } from "../online/test/signInRig.ts";
import { WEB_PURCHASE_NOTE } from "../platform/webPlatformPurchases.ts";
import { preloadOnly } from "../test/preloadOnly.ts";
import { settle } from "../test/screen.ts";
import { OWNED, SIGNED_IN, SIGN_IN, SIGN_IN_AGAIN } from "./purchaseText.ts";
import { CHECKOUT, CODE, OWNS, purchaseScreen, refusal } from "./test/purchaseScreen.tsx";

// Only the screens these tests open are fetched (#1184), so they check at once.
beforeAll(() => preloadOnly(OnlineScreen, SettingsScreen, SignInToBuy));

const { screen, button, press, giftField, redeem, signInHere, alerts, mount, reachOffer } = purchaseScreen();

describe("the Full Game offer on the web (#685)", () => {
  it("has an enabled buy button that, tapped signed out, opens sign-in and not the payment page", async () => {
    const { fake, opened } = await mount({ signedIn: false });
    await reachOffer();
    expect(screen.textContent).toContain(WEB_PURCHASE_NOTE);
    expect(button(OFFER_BUY)!.disabled).toBe(false);
    await press(OFFER_BUY);
    expect(button("Send code")).toBeDefined();
    expect(fake.calls()).toEqual([]);
    expect(opened).toEqual([]);
  });

  it("buys, says a refusal in words, and sells nothing more once Restore purchase finds a web entitlement", async () => {
    const { fake, opened } = await mount();
    await reachOffer();
    fake.answerCall({ status: 503, body: { ok: false, error: { code: "checkoutUnavailable", message: "x" } } });
    await press(OFFER_BUY);
    expect(alerts()).toContain("Buying isn't available right now. Try again later.");
    expect(opened).toEqual([]);
    fake.answerCall({ status: 200, body: { ok: true, url: CHECKOUT } });
    await press(OFFER_BUY);
    expect(opened).toEqual([CHECKOUT]);
    expect(giftField(), "the gift code field is on the offer").not.toBeNull();
    fake.answerNext(OWNS);
    await press("Restore purchase");
    expect(screen.textContent).toContain(OWNED);
    expect(button(OFFER_BUY)).toBeUndefined();
    await press("Back");
    expect(button(OFFER_BUTTON), "an owner's home menu offers nothing").toBeUndefined();
  });

  it("stops selling once a gift code is refused because the game is already owned", async () => {
    const { fake } = await mount();
    await reachOffer();
    fake.answerCall(refusal(409, "alreadyOwned"));
    fake.answerNext(OWNS);
    await redeem(CODE);
    expect(alerts()).toBe("You already own the Full Game.");
    expect(screen.textContent).toContain(OWNED);
    expect(button(OFFER_BUY)).toBeUndefined();
    await press("Back");
    expect(button(OFFER_BUTTON)).toBeUndefined();
  });

  it("keeps its buy button disabled, with no sentence or controls, where the Platform sells nothing", async () => {
    await mount({ sells: false });
    await reachOffer();
    expect(button(OFFER_BUY)!.disabled).toBe(true);
    expect(screen.textContent).not.toContain(WEB_PURCHASE_NOTE);
    expect(button("Restore purchase")).toBeUndefined();
    expect(giftField()).toBeNull();
  });
});

describe("signing in to buy or redeem (playtest, 27 Dec 2026)", () => {
  const title = (): string | null | undefined => screen.querySelector("h1")?.textContent;
  /** The offer a free player opens from the home page. */
  const homeOffer = async (options: Parameters<typeof mount>[0] = {}) => {
    const rig = await mount({ signedIn: false, ...options });
    await reachOffer();
    return rig;
  };

  it("says the sign-in is for buying, then opens the payment page by itself, once", async () => {
    const { fake, opened } = await homeOffer();
    await press(OFFER_BUY);
    expect(title()).toBe(SIGN_IN.buy.title);
    expect(screen.textContent).toContain(SIGN_IN.buy.note);
    fake.answerCall({ status: 200, body: { ok: true, url: CHECKOUT } });
    await signInHere();
    expect(opened).toEqual([CHECKOUT]);
    expect(fake.calls()).toHaveLength(1);
  });

  it("never sends a player who already owns the game to pay, even while that is still being read", async () => {
    const { fake, opened } = await homeOffer();
    await press(OFFER_BUY);
    const release = fake.hold();
    fake.answerNext(OWNS);
    await signInHere();
    expect(fake.calls()).toEqual([]);
    await act(async () => release());
    await settle();
    expect(screen.textContent).toContain(OWNED);
    expect(button(OFFER_BUY)).toBeUndefined();
    expect(fake.calls()).toEqual([]);
    expect(opened).toEqual([]);
  });

  it("goes back to the offer from the sign-in steps", async () => {
    await homeOffer();
    await press(OFFER_BUY);
    await press("Back");
    expect(screen.textContent).toContain(OFFER_TEXT);
  });

  it("says the code isn't used yet, keeps it through sign-in, and redeems it on the player's press", async () => {
    const { fake } = await homeOffer();
    await redeem(CODE);
    expect(title()).toBe(SIGN_IN.redeem.title);
    expect(screen.textContent).toContain(SIGN_IN.redeem.note);
    await signInHere();
    expect(screen.textContent).toContain(SIGNED_IN.redeem);
    expect(giftField()!.value).toBe(CODE);
    expect(fake.calls()).toEqual([]);
    fake.answerCall({ status: 200, body: { ok: true, status: "redeemed", message: "x" } });
    fake.answerNext(OWNS);
    await redeem(giftField()!.value);
    expect(screen.textContent).toContain("Gift code redeemed.");
    expect(screen.textContent).toContain(OWNED);
    expect(giftField()!.value).toBe("");
  });

  it("keeps the typed code for a player who goes back to the offer, and forgets it at home", async () => {
    await homeOffer();
    await redeem(CODE);
    await press("Back");
    expect(giftField()!.value).toBe(CODE);
    expect(screen.querySelector("details")!.open).toBe(true);
    await press("Back");
    await reachOffer();
    expect(giftField()!.value).toBe("");
  });

  it("asks a player whose sign-in the server refuses to sign out first, and keeps the code meanwhile", async () => {
    const { fake } = await homeOffer({ signedIn: true });
    fake.answerCall({ status: 401, body: { ok: false, error: { code: "notSignedIn", message: "x" } } });
    await redeem(CODE);
    expect(alerts()).toContain(SIGN_IN_AGAIN);
    expect(fake.calls()).toHaveLength(1);
    await press("Sign out");
    expect(alerts()).not.toContain(SIGN_IN_AGAIN);
    await signInHere();
    expect(giftField()!.value).toBe(CODE);
    expect(fake.calls()).toHaveLength(1);
  });

  it.each(["the checkout", "the check of what is owned"])(
    "says why when the server refuses the sign-in just made here, at %s, and Back is still the offer",
    async (where) => {
      const { fake, opened } = await homeOffer();
      await press(OFFER_BUY);
      if (where === "the checkout") fake.answerCall(refusal(401, "notSignedIn"));
      else fake.answerNext({ status: 401, body: {} });
      await signInHere();
      expect(alerts()).toBe(SIGN_IN_AGAIN);
      expect(screen.textContent).not.toContain(SIGNED_IN.buy);
      expect(button(OFFER_BUY)).toBeUndefined();
      await press("Sign out");
      expect(alerts()).toBe("");
      fake.answerCall({ status: 200, body: { ok: true, url: CHECKOUT } });
      await signInHere();
      expect(opened).toEqual([CHECKOUT]);
      await press("Home");
      await reachOffer();
      fake.answerCall(refusal(401, "notSignedIn"));
      await press(OFFER_BUY);
      expect(alerts()).toBe(SIGN_IN_AGAIN);
      await press("Back");
      expect(screen.textContent).toContain(OFFER_TEXT);
    },
  );

  it("goes back to the offer after the server refused a code with the sign-in just made here", async () => {
    const { fake } = await homeOffer();
    await redeem(CODE);
    await signInHere();
    fake.answerCall(refusal(401, "notSignedIn"));
    await redeem(giftField()!.value);
    expect(alerts()).toBe(SIGN_IN_AGAIN);
    await press("Back");
    expect(screen.textContent).toContain(OFFER_TEXT);
    expect(giftField()!.value).toBe(CODE);
  });
});

describe("the account area (#685)", () => {
  const account = async (options: Parameters<typeof mount>[0] = {}) => {
    const rig = await mount(options);
    await press("Play online");
    return rig;
  };

  it("offers buying, with the sentence about other platforms, Restore purchase and the gift code field", async () => {
    const { fake, opened } = await account();
    expect(screen.textContent).toContain(WEB_PURCHASE_NOTE);
    expect(button("Restore purchase")).toBeDefined();
    expect(giftField()).not.toBeNull();
    fake.answerCall({ status: 200, body: { ok: true, url: CHECKOUT } });
    await press(OFFER_BUY);
    expect(opened).toEqual([CHECKOUT]);
  });

  it("is not there where the Platform sells nothing", async () => {
    await account({ sells: false });
    expect(button(OFFER_BUY)).toBeUndefined();
    expect(button("Restore purchase")).toBeUndefined();
  });

  it("says Restore purchase found nothing, and shows the game as owned once it is", async () => {
    const { fake } = await account();
    await press("Restore purchase");
    expect(screen.textContent).toContain("No purchase found on this account.");
    fake.answerNext(OWNS);
    await press("Restore purchase");
    expect(screen.textContent).toContain("Your Full Game is restored.");
    expect(screen.textContent).toContain("You own the Full Game.");
    expect(button(OFFER_BUY)).toBeUndefined();
  });

  it("stops saying the game is owned after a refund, once Restore purchase has read again", async () => {
    const fake = fakeEntitlements({ [STORED.refreshToken]: STORED.userId });
    fake.answerNext(OWNS);
    await account({ fake });
    expect(screen.textContent).toContain("You own the Full Game.");
    await press("Restore purchase");
    expect(screen.textContent).not.toContain("You own the Full Game.");
    expect(button(OFFER_BUY)).toBeDefined();
  });

  it("redeems a good gift code and shows the game as owned", async () => {
    const { fake } = await account();
    fake.answerCall({ status: 200, body: { ok: true, status: "redeemed", message: "x" } });
    fake.answerNext(OWNS);
    await redeem(CODE);
    expect(screen.textContent).toContain("Gift code redeemed.");
    expect(screen.textContent).toContain("You own the Full Game.");
    expect(giftField()!.value).toBe("");
  });

  it.each([
    [409, "codeUsed", "That gift code has already been used."],
    [404, "unknownCode", "No gift code matches that. Check it and try again."],
  ])("shows the refusal of a %i %s gift code in words and keeps what was typed", async (status, code, words) => {
    const { fake } = await account();
    fake.answerCall({ status, body: { ok: false, error: { code, message: "server words" } } });
    await redeem(CODE);
    expect(alerts()).toContain(words);
    expect(screen.textContent).not.toContain("server words");
    expect(giftField()!.value).toBe(CODE);
  });
});
