// The purchase game's payment (--game purchase, #1238): a stand-in for Paddle's script, answered in the page's own
// routes (page.ts), so Paddle is never contacted. Like the real one it opens a card form over the pay page
// (src/platform/pay/payPage.ts) and reports `checkout.completed` or `checkout.closed`. It takes the test card only, so
// nobody's real card can be used, and it says on screen that it is a test shop with no real money.
import { SHOP_KEY, TEST_CARD } from "../buyer/shop.ts";
import type { PaddleApi, PaddleOptions } from "../../src/platform/pay/payPage.ts";
import type { GameKind } from "./games.ts";

/** An address off the app's server that the harness answers itself. */
export type PageRoute = { url: string; contentType: string; body: string };

const PADDLE_SCRIPT = "https://cdn.paddle.com/paddle/v2/paddle.js";

/** How long after the payment the server knows of it: long enough that the home screen, slow to load on a busy
 *  computer, still has to look for it. */
const CONFIRMED_AFTER_MS = 10_000;

type Config = { key: string; card: string; confirmedAfterMs: number };

const STYLE = `
  #checkout-back { position: fixed; inset: 0; background: rgb(0 0 0 / 60%); display: grid; place-items: center; }
  #checkout { background: #fff; color: #1a1a1a; font: 16px system-ui, sans-serif; width: 400px; padding: 24px; border-radius: 8px; }
  #checkout h2 { margin: 0; font-size: 20px; }
  #checkout header { display: flex; justify-content: space-between; align-items: center; }
  #checkout label { display: block; margin-top: 12px; }
  #checkout input { display: block; box-sizing: border-box; width: 100%; height: 44px; font: inherit; padding: 0 8px; }
  #checkout button { min-height: 44px; min-width: 44px; font: inherit; cursor: pointer; }
  #checkout .pay { width: 100%; margin-top: 16px; }
  #checkout .test { background: #fff3c4; padding: 8px; }
  #checkout [role="alert"] { color: #b00020; }`;

const FORM = `
  <div id="checkout" role="dialog" aria-label="Checkout">
    <header><h2>Full Game</h2><button type="button" class="close" aria-label="Close checkout">✕</button></header>
    <p class="test">Test shop: no real money. Only the test card ${TEST_CARD} works, with any later date and any 3 digits.</p>
    <form novalidate>
      <label>Email <input name="email" type="email" autocomplete="off"></label>
      <label>Card number <input name="card" inputmode="numeric" autocomplete="off"></label>
      <label>Expiry (MM/YY) <input name="expiry" inputmode="numeric" autocomplete="off"></label>
      <label>Security code <input name="cvc" inputmode="numeric" autocomplete="off"></label>
      <p role="alert"></p>
      <button type="submit" class="pay">Pay</button>
    </form>
  </div>`;

// Runs in the pay page: it is sent there as text, so it may use only its arguments and the browser.
function standIn(config: Config, style: string, form: string): void {
  /** What is wrong with the form, in words; null when the payment goes through. */
  const problem = (data: FormData): string | null => {
    const field = (name: string): string => {
      const typed = data.get(name);
      return typeof typed === "string" ? typed.replaceAll(/\s/g, "") : "";
    };
    if (!/^[^@]+@[^@]+$/.test(field("email"))) return "Enter an email address.";
    if (field("card") !== config.card.replaceAll(" ", "")) return "This card was declined. Use the test card above.";
    const [, month, year] = /^(\d\d)\/?(\d\d)$/.exec(field("expiry")) ?? [];
    const ends = month && +month >= 1 && +month <= 12 ? new Date(2000 + Number(year), +month) : null;
    if (!ends || ends.getTime() <= Date.now()) return "Enter a later date, as MM/YY.";
    return /^\d{3}$/.test(field("cvc")) ? null : "Enter the 3-digit security code.";
  };
  const open = (options: PaddleOptions): void => {
    const sheet = document.createElement("style");
    sheet.textContent = style;
    const back = document.createElement("div");
    back.id = "checkout-back";
    back.innerHTML = form;
    document.head.append(sheet);
    document.body.append(back);
    back.querySelector(".close")!.addEventListener("click", () => {
      back.remove();
      options.eventCallback({ name: "checkout.closed" });
    });
    const fields = back.querySelector("form")!;
    fields.addEventListener("submit", (event) => {
      event.preventDefault();
      const wrong = problem(new FormData(fields));
      fields.querySelector('[role="alert"]')!.textContent = wrong ?? "";
      if (wrong !== null) return;
      sessionStorage.setItem(config.key, JSON.stringify({ at: Date.now() + config.confirmedAfterMs, source: "paid" }));
      options.eventCallback({ name: "checkout.completed" });
      fields.innerHTML = "<p><output>Payment complete. Taking you back…</output></p>";
      setTimeout(() => location.assign(options.checkout.settings.successUrl), 1000);
    });
  };
  const paddle: PaddleApi = { Environment: { set: () => {} }, Initialize: open };
  Object.assign(globalThis, { Paddle: paddle });
}

/** The addresses off the app's server that a game's page may ask for, with the harness's own answers. */
export function pageRoutes(kind: GameKind | undefined): PageRoute[] {
  if (kind !== "purchase") return [];
  const config: Config = { key: SHOP_KEY, card: TEST_CARD, confirmedAfterMs: CONFIRMED_AFTER_MS };
  const args = [config, STYLE, FORM].map((arg) => JSON.stringify(arg)).join(", ");
  return [{ url: PADDLE_SCRIPT, contentType: "text/javascript", body: `(${standIn.toString()})(${args});` }];
}
