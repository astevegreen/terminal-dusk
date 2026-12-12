// Moving about a replay and opening its cards (#785; not a test file: only *.e2e.ts files are tests). Long walks
// between frames step inside the page, one Forward or Back at a time, waiting for each step to draw. A step whose
// era change is checked is a real click (`stepOnce`), and its change is read from the era-switch recorder.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { firstDeckCardRules, firstDeckRuleset, firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { liftedCard } from "../answer.ts";
import { tapMiddle, tapRegion } from "../mapTaps.ts";
import { logButton } from "../menu.ts";
import { countryInView, REGION } from "./era1Views.ts";
import { clearEraSwitches, eraSwitches } from "./eraSwitch.ts";
import type { EraSwitch } from "./eraSwitch.ts";
import type { Box } from "./stateChecks.ts";

const controls = (page: Page): Locator => page.getByRole("navigation", { name: "Replay controls" });

/** The replay's step now, counting from 1, as "Move N of M" says it. */
export async function moveNow(page: Page): Promise<number> {
  const text = await page.locator(".replay-move").innerText();
  return Number(/^Move (\d+) of/.exec(text)?.[1]);
}

/** The replay's number of steps, M in "Move N of M". */
export async function movesInAll(page: Page): Promise<number> {
  const text = await page.locator(".replay-move").innerText();
  return Number(/ of (\d+)$/.exec(text)?.[1]);
}

/**
 * Steps inside the page until the step is `move`, or (with a theme) until the game's root wears `theme`, and returns
 * the step it stopped at; -1 when it ran out of steps first.
 */
export const stepTo = (page: Page, to: { move: number } | { theme: string }): Promise<number> =>
  page.evaluate(async (target) => {
    const move = (): number =>
      Number(/^Move (\d+) of/.exec(document.querySelector(".replay-move")?.textContent ?? "")?.[1]);
    const reached = (): boolean =>
      "move" in target
        ? move() === target.move
        : document.querySelector<HTMLElement>(".game")?.dataset.theme === target.theme;
    const button = (name: string): HTMLButtonElement | undefined =>
      [...document.querySelectorAll<HTMLButtonElement>(".replay-controls button")].find(
        (b) => b.textContent?.trim() === name,
      );
    while (!reached()) {
      const back = "move" in target && move() > target.move;
      const next = button(back ? "Back" : "Forward");
      if (next === undefined || next.disabled) return -1;
      const from = move();
      next.click();
      while (move() === from) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return move();
  }, to);

/** One real click on a step control, and the era change it made, if any. Animations are given a frame to start. */
export async function stepOnce(page: Page, name: "Forward" | "Back" | "First" | "Last"): Promise<EraSwitch | null> {
  await clearEraSwitches(page);
  const from = await moveNow(page);
  await controls(page).getByRole("button", { name, exact: true }).click();
  await expect.poll(() => moveNow(page)).not.toBe(from);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  const switches = await eraSwitches(page);
  expect(switches.length, `${name} changed the theme at most once`).toBeLessThanOrEqual(1);
  return switches[0] ?? null;
}

/** Each era's card with the longest rules text, from the content package (the first deck's cards). */
export function longestCards(): Record<string, string> {
  const longest: Record<string, { name: string; length: number }> = {};
  for (const card of firstDeckRuleset.cards) {
    const length = (firstDeckCardRules(card.id) ?? "").length;
    if (length > (longest[card.era]?.length ?? -1)) longest[card.era] = { name: firstDeckCardName(card.id), length };
  }
  return Object.fromEntries(Object.entries(longest).map(([era, { name }]) => [era, name]));
}

/** Opens the card named `name` whole from wherever the frame shows it: both hands, Discard, Removed, or the log.
 *  Returns where it was found, or null (everything opened is closed again). */
export async function openCardNamed(page: Page, name: string): Promise<string | null> {
  for (const pile of ["hands", "discard", "removed"]) {
    const button = page.getByTestId("hand").locator(`.strip-pile[data-pile="${pile}"]`);
    if ((await button.count()) === 0) continue;
    await button.click();
    const sheet = page.locator(`.game-pile-sheet[data-pile="${pile}"]`);
    await expect(sheet).toBeVisible();
    const card = sheet.locator(`.pile-card[aria-label^="${name}, "]`);
    if ((await card.count()) > 0) {
      // Opening a card closes its sheet (piles.tsx).
      await card.first().click();
      await expect(liftedCard(page)).toHaveCount(1);
      return pile;
    }
    await sheet.getByRole("button", { name: "Close", exact: true }).click();
    await expect(sheet).toBeHidden();
  }
  await logButton(page).click();
  const log = page.getByRole("dialog", { name: "Game log" });
  await expect(log).toBeVisible();
  const card = log.locator(".log-card", { hasText: name });
  if ((await card.count()) > 0) {
    await card.first().click();
    await expect(liftedCard(page)).toHaveCount(1);
    return "the log";
  }
  await log.getByRole("button", { name: "Close", exact: true }).click();
  await expect(log).toBeHidden();
  return null;
}

const roundBox = (b: Box): Box => ({
  x: Math.round(b.x * 10) / 10,
  y: Math.round(b.y * 10) / 10,
  width: Math.round(b.width * 10) / 10,
  height: Math.round(b.height * 10) / 10,
});

/** The box of the card opened whole, to a tenth of a pixel. */
export const liftedBox = async (page: Page): Promise<Box> => roundBox((await liftedCard(page).boundingBox())!);

/** Zooms into `REGION`, opens the first country of it in view and returns that country's name and its details' box,
 *  then closes the details and goes back to the whole map. The move's notes are hidden meanwhile: with none, the
 *  region is framed the same way in every era, so only the theme can move the box (#972, Decision (architect)). */
export async function countryDetailsBox(page: Page): Promise<{ country: string; box: Box }> {
  const map = page.getByTestId("map-area");
  const hide = await page.addStyleTag({
    content: ".game > .move-notes, .game > .lasting-dock { display: none !important; }",
  });
  await expect(page.locator(".game > .move-notes")).toBeHidden();
  await expect(page.locator(".game > .lasting-dock")).toBeHidden();
  await tapRegion(page, REGION);
  await expect(page.getByRole("navigation", { name: "Region shown" })).toBeVisible();
  const index = await countryInView(page, REGION);
  expect(index, `a country of ${REGION} in view`).toBeGreaterThanOrEqual(0);
  const marker = map.locator(".dm-marker").nth(index);
  const country = ((await marker.locator(".dm-sr").textContent()) ?? "").split(":")[0]!;
  await tapMiddle(page, marker.locator(".dm-tap"));
  const details = map.locator(".dm-details-box");
  await expect(details).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const box = roundBox((await details.boundingBox())!);
  await details.locator(".dm-details-close").click();
  await expect(details).toBeHidden();
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await hide.evaluate((el) => (el as Element).remove());
  return { country, box };
}
