// The instrumented game page every runner plays on: the app in Chromium at the desktop size, with every request off
// the app's own server (and, online, its server stack) blocked, the page's random numbers fixed from a logged seed,
// moves at Normal speed as a new player has them (a scripted player's at Instant), the AI's difficulty chosen, an
// optional planted problem, and the harness-only read of the game ("truth") that signals.ts uses. The game server (AI
// testers) and the human runner (the owner) share it, so both logs read alike.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { SHOP_KEY } from "../buyer/shop.ts";
import { SESSION_KEY } from "../../src/online/signIn.ts";
import { fixRandom, instantMoves } from "../start.ts";
import { VIEWPORT } from "./coords.ts";
import type { GameKind } from "./games.ts";
import { allowedRequest } from "./network.ts";
import { pageRoutes } from "./paddleStandIn.ts";
import { plantScript } from "./plants.ts";
import type { AiTier, OnlinePlay } from "./session.ts";
import type { Truth } from "./signals.ts";
import { ONLINE_START_MS, watchMove } from "./watching.ts";

export const SETTLE_MS = 250; // after input, let a move or an effect play before the next look
export const FIRST_SETTLE_MS = 500; // after the page loads

/** The storage key the home panel keeps the AI's difficulty under (src/vsAi/difficulty.tsx TIER_KEY). */
const TIER_KEY = "vsAi.difficulty";

/** What a player would notice that the page's DOM doesn't show: browser dialogs, page errors, blocked requests. */
export type Pending = { dialogs: string[]; pageErrors: string[]; blocked: string[] };

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export const nextFrames = (p: Page, n = 2): Promise<void> =>
  p.evaluate(
    (count) =>
      new Promise<void>((done) => {
        const tick = (left: number): void => {
          if (left <= 0) done();
          else requestAnimationFrame(() => tick(left - 1));
        };
        tick(count);
      }),
    n,
  );

/** Lets a move or an effect play out, as a player waits a moment before looking. */
export async function settle(p: Page, ms = SETTLE_MS): Promise<void> {
  await nextFrames(p, 3);
  await sleep(ms);
}

export type OpenGame = {
  gameUrl: string;
  /** The purchase game's payment script is answered by the harness (paddleStandIn.ts). */
  kind?: GameKind;
  plant?: string | null;
  /** false opens a window a person plays in. */
  headless?: boolean;
  pending: Pending;
  beforeLoad?: (context: BrowserContext) => Promise<void>;
  seed?: number;
  tier?: AiTier;
  /** Moves show at once, for a script that plays: nobody is watching them. */
  instant?: boolean;
  online?: OnlinePlay;
};

/**
 * Signs the page in once, as if the player had signed in on an earlier visit. A later load of the page keeps what the
 * app has stored since: a renewed session, or none after Sign out.
 */
async function signIn(page: Page, sessionFile: string): Promise<void> {
  await page.addInitScript(
    ([key, session]) => {
      const done = "playtest.signedIn";
      if (sessionStorage.getItem(done) !== null) return;
      sessionStorage.setItem(done, "1");
      localStorage.setItem(key, session);
    },
    [SESSION_KEY, readFileSync(sessionFile, "utf8")] as const,
  );
}

/** Opens the game's start page. */
export async function openGame(o: OpenGame): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  const browser = await chromium.launch({ headless: o.headless ?? true });
  try {
    return { browser, ...(await openPage(browser, o)) };
  } catch (error) {
    // Nobody else holds this browser yet, and one left open keeps the harness from ending.
    await browser.close();
    throw error;
  }
}

async function openPage(browser: Browser, o: OpenGame): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const origins = [o.gameUrl, ...(o.online ? [o.online.stackUrl] : [])];
  const routes = pageRoutes(o.kind);
  await context.route("**/*", (route) => {
    const url = route.request().url();
    const own = routes.find((r) => r.url === url);
    if (own) return route.fulfill({ contentType: own.contentType, body: own.body });
    if (allowedRequest(url, origins)) return route.continue();
    o.pending.blocked.push(url);
    return route.abort();
  });
  if (o.plant) await context.addInitScript(plantScript(o.plant));
  if (o.beforeLoad) await o.beforeLoad(context);
  const page = await context.newPage();
  if (o.seed !== undefined) await fixRandom(page, o.seed);
  if (o.instant) await instantMoves(page);
  if (o.tier) await page.addInitScript(([key, tier]) => localStorage.setItem(key, tier), [TIER_KEY, o.tier] as const);
  if (o.online?.sessionFile) await signIn(page, o.online.sessionFile);
  page.on("dialog", (d) => {
    o.pending.dialogs.push(`${d.type()}: ${d.message()}`);
    d.accept().catch(() => {});
  });
  page.on("pageerror", (err) => o.pending.pageErrors.push(err.message));
  await page.goto(o.gameUrl, { waitUntil: "load" });
  await settle(page, FIRST_SETTLE_MS);
  return { context, page };
}

/** What the banner says of the move playing now, or null when none plays (or the page can't be read). */
export function beatPlaying(page: Page): Promise<string | null> {
  return page
    .evaluate(() => document.querySelector<HTMLElement>('[data-testid="move-beat"]')?.innerText ?? null)
    .catch(() => null);
}

/** Watches the move an input set off, as a player would; calls `picture` for each moment held to be read and gives the lines. */
export function watchPlaying(page: Page, picture: () => Promise<void>, online = false): Promise<string[]> {
  return watchMove({
    startsWithin: online ? ONLINE_START_MS : 0,
    beat: () => beatPlaying(page),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: () => Date.now(),
    picture,
  });
}

/**
 * Harness-only: the screen in front and, in a game, the human side's state from `window.__tdPlaytest`. Never shown to
 * a tester. `uiHash` changes whenever the page's text, a field's value or the map's zoom does, so an input that
 * changed nothing on screen can be told from one that did.
 */
export async function readTruth(page: Page): Promise<Truth> {
  try {
    return await page.evaluate((shopKey) => {
      const visible = (el: Element | null | undefined): el is HTMLElement =>
        !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
      const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]')].filter(
        visible,
      );
      const top = dialogs.at(-1);
      const dialogName = top
        ? (top.getAttribute("aria-label") ?? top.querySelector("h1,h2,h3")?.textContent ?? "dialog").trim().slice(0, 40)
        : null;
      const probe = (globalThis as { __tdPlaytest?: Record<string, unknown> | null }).__tdPlaytest ?? null;
      let screen = "menu";
      if (dialogName) screen = `dialog: ${dialogName}`;
      else if (probe) screen = probe["status"] === "over" ? "game over" : "game";
      else if (visible(document.querySelector(".home-panel"))) screen = "home";
      else if ([...document.querySelectorAll("button")].some((b) => b.textContent.startsWith("Play as ")))
        screen = "side picker";
      else if (visible(document.querySelector("#lobby-new"))) screen = "lobby";
      else {
        // A menu screen of its own (sign-in, Profile, Replays, Continue) goes by its heading.
        const heading = document.querySelector("main.screen h1")?.textContent?.trim();
        if (heading) screen = `screen: ${heading.slice(0, 40)}`;
      }
      const values = [...document.querySelectorAll("input, textarea, select")]
        .map((f) => (f as HTMLInputElement).value)
        .join("|");
      const zoom = [...document.querySelectorAll<HTMLElement>(".dm-world")].map((e) => e.style.transform).join("|");
      const raw = `${document.body?.innerText ?? ""}|${values}|${zoom}|${screen}`;
      let h = 0;
      for (let i = 0; i < raw.length; i++) h = (Math.imul(h, 31) + (raw.codePointAt(i) ?? 0)) | 0;
      const chip = document.querySelector(".side-chip-you")?.closest<HTMLElement>(".side-chip");
      const side = chip?.dataset["side"] === "lio" || chip?.dataset["side"] === "sae" ? chip.dataset["side"] : null;
      const purchase = sessionStorage.getItem(shopKey);
      const planted = (globalThis as { __playtestPlanted?: number }).__playtestPlanted;
      return {
        inGame: probe !== null,
        screen,
        uiHash: (h >>> 0).toString(16),
        side,
        ...probe,
        ...(planted === undefined ? {} : { planted }),
        ...(purchase === null ? {} : { bought: (JSON.parse(purchase) as { source: "paid" | "gift" }).source }),
      };
    }, SHOP_KEY);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}
