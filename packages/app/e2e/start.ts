// Shared starts for the Playwright smoke tests (not a test file: only *.e2e.ts files are tests).
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerOnce, questionOf } from "./answer.ts";
import { mapForm } from "./mapTaps.ts";

/**
 * Opens every page of `page` with the move speed at Instant (#885), as playwright.config.ts opens the dev server's
 * pages, so each move shows at once. For pages on another address (the built app, builtApp.ts) or in a browser context
 * a test makes itself (e2e-stack/), which the config's saved storage does not reach.
 */
export async function instantMoves(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("move.speed", "instant"));
}

/**
 * Makes the page's random numbers a fixed sequence from `seed`, before the app loads. The app takes its game seed
 * and the AI's seed only from crypto.getRandomValues (appRoot.tsx), and the Easy AI is deterministic from its seed, so
 * the same seed plays the same game every run: a test that needs a decision the game reaches only sometimes is seeded
 * to reach it (#505).
 */
export async function fixRandom(page: Page, seed: number): Promise<void> {
  await page.addInitScript((start: number) => {
    let s = start >>> 0 || 1;
    // xorshift32: a small fixed sequence, only for the test's page.
    const next = (): number => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s;
    };
    const fill = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array) for (let i = 0; i < array.length; i++) array[i] = next();
      else if (array !== null) {
        const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        for (let i = 0; i < bytes.length; i++) bytes[i] = next() & 0xff;
      }
      return array;
    };
    crypto.getRandomValues = fill as typeof crypto.getRandomValues;
  }, seed);
}

/**
 * Makes the page's AI the tutorial's gentler Easy (#1090), before the app loads: every `start` message to a worker
 * also asks for the "tutorial" style. For tests of screens that a game must reach (a later era, the game's end), not
 * of the AI's strength: since #1090 Easy beats the scripted human before turn 4.
 */
export async function gentleAi(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage as (this: Worker, ...args: unknown[]) => void;
    const gentle = function (this: Worker, message: unknown, ...rest: unknown[]): void {
      const start = typeof message === "object" && message !== null && (message as { kind?: unknown }).kind === "start";
      post.call(this, start ? { ...message, style: "tutorial" } : message, ...rest);
    };
    Worker.prototype.postMessage = gentle as typeof Worker.prototype.postMessage;
  });
}

/**
 * The app as a signed-in owner of the Full Game sees it (e2e/owner/): a free player's games against the AI stop after
 * Era 1 (#686), so a test of a full game opens this page.
 */
export const OWNER_PAGE = "/e2e/owner/index.html";

/**
 * A page whose "Play against the AI" plays a game with no map (e2e/nomap/): none of the app's own home buttons does
 * since #767, but online games stored before #768 and older replays still draw that layout.
 */
export const NO_MAP_PAGE = "/e2e/nomap/index.html";

/** Each full game's home button, and how its side picker's note starts. */
const OWNER_NOTES = {
  "Play against the AI": /^First deck, the base game: 10 turns/,
  "Play 1991 to 2027": /^The 1991 to 2027 game: 11 turns/,
} as const;

/**
 * Opens an owner's side picker for the game behind `button`, and waits until it shows the full game: until the app
 * has read what the player owns, the same button leads to the free game. With a `tier`, that difficulty is chosen on
 * the home panel first (#769).
 */
export async function openOwnerGame(
  page: Page,
  button: keyof typeof OWNER_NOTES,
  tier?: "Easy" | "Medium" | "Hard",
): Promise<void> {
  await page.goto(OWNER_PAGE);
  if (tier) await page.getByRole("radio", { name: tier }).check();
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText(OWNER_NOTES[button])).toBeVisible();
}

/**
 * Opens the full six-region map game against the AI as LIO, as an owner, and waits for the first decision; returns
 * the map area. With a `seed`, the game is the same every run (fixRandom).
 */
export async function startSixRegionGame(page: Page, seed?: number): Promise<Locator> {
  if (seed !== undefined) await fixRandom(page, seed);
  await openOwnerGame(page, "Play against the AI");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  // A test that starts a second game in one page has the first one saved, and is asked before losing it.
  const replace = page.getByRole("button", { name: "Start a new game", exact: true });
  await expect(questionOf(page).or(replace)).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await playOpening(page);
  return page.getByTestId("map-area");
}

/**
 * The opening's questions before turn 1 (#1073): the secret bid, the winner's choice of order (#1097), and the placings
 * that come before any card.
 */
const OPENING_QUESTION = /bid in secret| won the bid: place |: place 1 influence \(/;

/**
 * Plays the opening before turn 1 (#1073) as a player does, the first choice each time: the bid's first number, on
 * winning it "Place first" (#1097), then the first glowing country for each opening influence. Returns at turn 1's first question, once the hands are dealt,
 * with the whole map showing again, as a game with no opening starts (a tap on a badge zooms into its region first).
 * A game with no opening (no map, or a map without one) returns at once.
 */
export async function playOpening(page: Page): Promise<void> {
  // Each answer waits for the one before it, so the opening is played one recursive step at a time.
  const step = async (n: number): Promise<void> => {
    if (n === 40) throw new Error("the opening never ended");
    await expect(questionOf(page)).toBeVisible();
    if (!OPENING_QUESTION.test((await questionOf(page).textContent()) ?? "")) return backToWholeMap(page);
    await answerOnce(page);
    return step(n + 1);
  };
  await step(0);
}

/** Shows the whole map again when a drawn map is zoomed in, and waits until it has settled there. */
async function backToWholeMap(page: Page): Promise<void> {
  const area = page.getByTestId("map-area");
  if ((await area.locator(".dm-world").count()) === 0 || (await mapForm(page)).whole) return;
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
}

/** The page's whole size, so a test can check it is no taller or wider than the screen. */
export function pageSize(page: Page): Promise<{ width: number; height: number }> {
  return page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
}
