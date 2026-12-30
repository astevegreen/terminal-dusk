// A choice you can't take looks unavailable and says why (#916), at 844x390 and 1280x800 on the card test page
// (cards/cards.tsx, the real game view on the six-region map): at Escalation 3 a realignment's countries in the first
// closed region dim, say "Closed while Escalation is 3 or more" on a hover, and in the details box a tap opens, which
// lies wholly on the screen; with 1 point left, a placing in a country SAE controls says "Not enough points" the same
// way, and one out of reach says so; no tap answers. (The tutorial coach's reason above the hand: tutorial.e2e.ts.)
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ratio } from "./contrastList.ts";
import { over, parseColour } from "./cssReader.ts";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { zoomDeep } from "./deepZoom.ts";
import { tapMiddle } from "./mapTaps.ts";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
}
const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);
const answers = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.answers.length);
const map = (page: Page): Locator => page.getByTestId("map-area");

/** Taps `country`'s marker from the whole map and returns its details box, after checking it says `why` on screen. */
async function expectTapSays(page: Page, country: string, why: string): Promise<void> {
  await map(page).getByRole("button", { name: "Whole map", exact: true }).click();
  const marker = map(page).locator(`.dm-marker[data-country="${country}"]`);
  await expect(marker).toHaveAttribute("data-pick", "dim");
  const name = (await marker.getAttribute("title"))!;
  // A hover says why: the marker's button carries the reason as its title, and a screen reader reads it in its name.
  await expect(marker.locator("button")).toHaveAttribute("title", `${name}. ${why}`);
  await expect(marker.locator("button")).toHaveAttribute("aria-disabled", "true");
  await expect(marker.locator(".dm-sr")).toHaveText(new RegExp(`\\. ${why}$`));
  const before = await answers(page);
  await tapMiddle(page, marker);
  const details = map(page).getByRole("dialog", { name });
  await expect(details).toBeVisible();
  const line = details.locator(".dm-details-why");
  await expect(line).toHaveText(why);
  const box = (await line.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height).toBe(
    true,
  );
  expect(await answers(page)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
}

test("a country in a closed region dims and says why on a hover and a tap, and answers nothing", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { ask: "realign", escalation: 3 });
  const closed = map(page).locator(".dm-marker[data-why]");
  await expect(closed.first()).toBeAttached();
  const country = (await closed.first().getAttribute("data-country"))!;
  await expectTapSays(page, country, "Closed while Escalation is 3 or more");
  // An open region's countries still glow.
  await expect(map(page).locator('.dm-marker[data-pick="glow"]').first()).toBeAttached();
});

test("a placing the point left does not pay for dims and says Not enough points", async ({ page }) => {
  await openCardsPage(page);
  const country = (await map(page).locator(".dm-marker").first().getAttribute("data-country"))!;
  await show(page, { ask: "placeOne", escalation: 0, saeHolds: country });
  await expectTapSays(page, country, "Not enough points");
  // Only the countries SAE controls dim, each saying the point does not pay for it: the one given to SAE here and the
  // one it took in its opening before turn 1 (#1073).
  const dimmed = map(page).locator(".dm-marker[data-why]");
  await expect(dimmed).toHaveCount(2);
  for (const button of await dimmed.locator("button").all()) {
    await expect(button).toHaveAttribute("title", /\. Not enough points$/);
  }
});

test("a country out of reach for placing dims and says why, zoomed in too", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { ask: "placeFew" });
  const far = map(page).locator(".dm-marker[data-why]");
  await expect(far.first()).toBeAttached();
  const country = (await far.first().getAttribute("data-country"))!;
  await expectTapSays(page, country, "Out of reach: place next to your influence");
  // All the way in, the box still opens whole beside its country.
  await zoomDeep(page, map(page));
  const view = (await map(page).locator(".dm-view").boundingBox())!;
  const inside = await far.evaluateAll((all, v) => {
    const shown = all.find((m) => {
      const r = m.querySelector(".dm-plaque")!.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      const on = document.elementFromPoint(x, y)?.closest(".dm-marker") === m;
      return on && x > v.x + 60 && x < v.x + v.width - 60 && y > v.y + 60 && y < v.y + v.height - 60;
    });
    return shown?.getAttribute("data-country") ?? null;
  }, view);
  expect(inside, "an out of reach country on the zoomed view").not.toBeNull();
  await tapMiddle(page, map(page).locator(`.dm-marker[data-country="${inside}"]`));
  const line = map(page).locator(".dm-details-why");
  await expect(line).toHaveText(/^Out of reach: /);
  await expect(line).toBeInViewport({ ratio: 1 });
  const dir = process.env["SHOTS_DIR"];
  if (dir !== undefined) await page.screenshot({ path: `${dir}/reach-${page.viewportSize()!.width}.png` });
});

test("in the List, a country out of reach says why in words that read, in every era's theme", async ({ page }) => {
  await openCardsPage(page);
  await show(page, { ask: "placeFew" });
  await page.getByRole("button", { name: "List", exact: true }).click();
  const off = page.locator('.map-pick[aria-disabled="true"]').first();
  await expect(off).toContainText("Out of reach: place next to your influence");
  for (const theme of ["terminal", "newsDesk", "dashboard"]) {
    const seen = await off.evaluate((button, name) => {
      button.closest<HTMLElement>(".game")!.dataset["theme"] = name;
      const row = button.closest(".map-badge, .map-box")!;
      return [button, row].map((el) => getComputedStyle(el).backgroundColor).concat(getComputedStyle(button).color);
    }, theme);
    const [own, row, text] = seen.map((c) => parseColour(c)!);
    expect(ratio(text!, over(own!, row!)), `${theme}: ${seen.join(", ")}`).toBeGreaterThanOrEqual(4.5);
  }
});

// A keyboard-only player reaches a dimmed country's reason by Tab (#916 follow-up): the country takes focus, its name
// says why, the map moves to show it (also zoomed in deep), Enter answers nothing and opens its details, Escape closes
// them and gives the focus back.
for (const deep of [false, true]) {
  test(`Tab reaches a dimmed country and says why, Enter answers nothing${deep ? ", zoomed in deep" : ""}`, async ({
    page,
  }) => {
    await openCardsPage(page);
    await show(page, { ask: "realign", escalation: 3 });
    const area = map(page);
    if (deep) await zoomDeep(page, area);
    const why = "Closed while Escalation is 3 or more";
    const dimmed = area.locator(".dm-marker[data-why] button");
    await expect(dimmed.first()).toBeAttached();
    const focusedWhy = (): Promise<boolean> =>
      page.evaluate(() => document.activeElement?.closest(".dm-marker")?.hasAttribute("data-why") === true);
    // Tab from the top of the page until the focus lands on a dimmed country: every glowing country is visited first,
    // so the dimmed ones with a reason do not crowd the way between two picks.
    const focusedGlow = (): Promise<boolean> =>
      page.evaluate(() => document.activeElement?.closest(".dm-marker")?.getAttribute("data-pick") === "glow");
    const glowing = await area.locator('.dm-marker[data-pick="glow"]').count();
    expect(glowing).toBeGreaterThan(0);
    const visited = new Set<string | null>();
    await page.locator("body").press("Tab");
    for (let i = 0; i < 80 && !(await focusedWhy()); i++) {
      if (await focusedGlow())
        visited.add(
          await page.evaluate(() => document.activeElement!.closest(".dm-marker")!.getAttribute("data-country")),
        );
      await page.keyboard.press("Tab"); // NOSONAR: one Tab at a time
    }
    expect(await focusedWhy()).toBe(true);
    expect(visited.size).toBe(glowing);
    const marker = page.locator(".dm-marker:has(button:focus)");
    await expect(marker.locator("button")).toHaveAttribute("aria-disabled", "true");
    await expect(marker.locator(".dm-sr")).toHaveText(new RegExp(`\\. ${why}$`));
    // The map moved to show it: its plaque lies inside the map area.
    const at = (await marker.locator(".dm-plaque:visible, .dm-badge:visible").first().boundingBox())!;
    const box = (await area.locator(".dm-view").boundingBox())!;
    expect(at.x + at.width).toBeGreaterThan(box.x);
    expect(at.x).toBeLessThan(box.x + box.width);
    expect(at.y + at.height).toBeGreaterThan(box.y);
    expect(at.y).toBeLessThan(box.y + box.height);
    const name = (await marker.getAttribute("title"))!;
    const before = await answers(page);
    await page.keyboard.press("Enter");
    const details = area.getByRole("dialog", { name });
    await expect(details).toBeVisible();
    await expect(details.locator(".dm-details-why")).toHaveText(why);
    expect(await answers(page)).toBe(before);
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    await expect(marker.locator("button")).toBeFocused();
  });
}
