// The rig of the purchase screen tests (#685): the whole app, mounted in a stand-in page (happy-dom) against a fake
// server, signed in or out. Nothing leaves the test, and the payment page is never opened: the address the app would
// open is recorded.
import { expect } from "vitest";
import { appGames } from "../../appGames.ts";
import { EntitledApp } from "../../entitlements/EntitledApp.tsx";
import { WEB_ROW, fakeEntitlements } from "../../entitlements/test/fakeEntitlements.ts";
import { OFFER_TEXT } from "../../home/FullGameOffer.tsx";
import { OFFER_BUTTON } from "../../home/HomeScreen.tsx";
import type { OnlineSetup } from "../../online/OnlineScreen.tsx";
import { SESSION_KEY } from "../../online/signIn.ts";
import { STORED } from "../../online/test/signInRig.ts";
import { memoryStore } from "../../platform/storage.ts";
import { webPlatformPurchases } from "../../platform/webPlatformPurchases.ts";
import { acted, settle, testScreen } from "../../test/screen.ts";
import { fakeTimers } from "../../transport/test/remoteGame.ts";

const ORIGIN = "https://app.test";
export const CHECKOUT = `${ORIGIN}/pay/?_ptxn=txn_01h8abcDEF`;
export const OWNS = { status: 200, body: [WEB_ROW] };
export const CODE = "ABCDE-FGHIJ-KLMNP-QRSTU";
/** Where the pay page comes back to once that checkout is paid. */
export const PAID = "?purchase=done&txn=txn_01h8abcDEF";
export const START = STORED.expiresAt - 3_600_000;
const newSeed = (): string => "s";
const newAiSeed = (): number => 1;

/** An Edge Function's refusal, as `answerCall` takes it. */
export const refusal = (status: number, code: string) => ({
  status,
  body: { ok: false, error: { code, message: "server words" } },
});

export function purchaseScreen() {
  const { screen, render, button, press } = testScreen();

  const giftField = (): HTMLInputElement | null => screen.querySelector('input[name="gift-code"]');
  async function redeem(code: string): Promise<void> {
    const input = giftField()!;
    expect(input.closest("label")?.textContent).toContain("Redeem a gift code");
    input.value = code;
    await acted(() => input.form!.requestSubmit());
    await settle();
  }
  /** The sign-in page's two steps, as the player in the fake server's stock replies. */
  async function signInHere(): Promise<void> {
    for (const [field, value] of [
      ["email", "ana@example.com"],
      ["code", "123456"],
    ] as const) {
      const input = screen.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
      input.value = value;
      await acted(() => input.form!.requestSubmit());
      await settle();
    }
  }
  const alerts = (): string => [...screen.querySelectorAll('[role="alert"]')].map((a) => a.textContent).join("|");

  let mounts = 0;
  /** Opens the app. Given the `store` of an earlier opening it is that browser again: a reload, or a later visit. */
  async function mount({
    signedIn = true,
    sells = true,
    search = "",
    store = memoryStore(),
    now = START,
    fake = fakeEntitlements({ [STORED.refreshToken]: STORED.userId }),
  } = {}) {
    if (signedIn) await store.set(SESSION_KEY, JSON.stringify(STORED));
    /** Every address the app opened instead of itself. */
    const opened: string[] = [];
    const timers = fakeTimers();
    const browser = {
      location: {
        href: `${ORIGIN}/${search}`,
        origin: ORIGIN,
        assign: (url: string | URL): void => {
          opened.push(`${url}`);
        },
      },
      history: { state: null, replaceState: () => {} },
    };
    const online: OnlineSetup = {
      auth: { url: "https://fake.supabase.test", anonKey: "fake-anon-key", fetch: fake.fetch },
      store,
      platform: "web",
      copy: () => {},
      ...(sells ? { purchases: webPlatformPurchases(browser, timers, { store, now: () => now }) } : {}),
    };
    await render(
      <EntitledApp
        key={++mounts}
        clock={() => now}
        newSeed={newSeed}
        newAiSeed={newAiSeed}
        {...appGames}
        online={online}
      />,
    );
    await settle();
    return { fake, opened, timers, store };
  }

  /** Opens the Full Game offer from the home page. */
  async function reachOffer(): Promise<void> {
    await press(OFFER_BUTTON);
    expect(screen.textContent).toContain(OFFER_TEXT);
  }

  return { screen, button, press, giftField, redeem, signInHere, alerts, mount, reachOffer };
}
