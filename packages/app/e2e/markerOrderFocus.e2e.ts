// Keyboard focus survives the map's markers changing order (#1025). A dimmed country with a reason stands after all the
// other countries (markerOrder.ts, #1021), so when Escalation closes a region, or opens it again, while a decision waits,
// React moves the markers' nodes; a browser can drop the focus of a moved node to the page, and the next Tab would start
// again from the top. On the card test page (cards/cards.tsx) the realignment's decision stays while Escalation changes.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";

async function openCardsPage(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
}
const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);
const answers = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.answers.length);

/** The country whose marker holds the focus, or null when the focus is anywhere else (the page, say). */
const focusedCountry = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.closest(".dm-marker")?.getAttribute("data-country") ?? null);

/** The countries' markers in the page's order, which is the order Tab visits them. */
const markerOrder = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll(".dm-marker")].map((m) => m.getAttribute("data-country")!));

/** Tabs from the top of the page, one press at a time, to a glowing country; returns it. */
async function tabToAPick(page: Page): Promise<string> {
  const glowing = (): Promise<boolean> =>
    page.evaluate(() => document.activeElement?.closest(".dm-marker")?.getAttribute("data-pick") === "glow");
  await page.locator("body").press("Tab");
  for (let i = 0; i < 80 && !(await glowing()); i++) await page.keyboard.press("Tab"); // NOSONAR: one Tab at a time
  expect(await glowing()).toBe(true);
  return (await focusedCountry(page))!;
}

test("Escalation closing a region while a pick has the focus moves the markers and keeps the focus on it", async ({
  page,
}) => {
  await openCardsPage(page);
  await show(page, { ask: "realign", escalation: 2 });
  await expect(page.locator(".dm-marker[data-why]")).toHaveCount(0);
  const pick = await tabToAPick(page);
  const was = await markerOrder(page);
  await show(page, { escalation: 3 });
  await expect(page.locator(".dm-marker[data-why]").first()).toBeAttached();
  const now = await markerOrder(page);
  expect(now).not.toEqual(was);
  // The pick's own place in the page changed (its region closed, so it moved behind the others), and it keeps the focus.
  expect(now.indexOf(pick)).not.toBe(was.indexOf(pick));
  expect(await focusedCountry(page)).toBe(pick);
  // The next Tab goes on from there, in the new order, not from the top of the page.
  await page.keyboard.press("Tab");
  expect(await focusedCountry(page)).toBe(now[now.indexOf(pick) + 1]);
});

test("Enter on a pick in a closed-region decision answers, and the markers coming back to the map's order keep the focus", async ({
  page,
}) => {
  await openCardsPage(page);
  await show(page, { ask: "realign", escalation: 3 });
  await expect(page.locator(".dm-marker[data-why]").first()).toBeAttached();
  const pick = await tabToAPick(page);
  const before = await answers(page);
  await page.keyboard.press("Enter");
  expect(await answers(page)).toBe(before + 1);
  const was = await markerOrder(page);
  await show(page, { escalation: 2 });
  await expect(page.locator(".dm-marker[data-why]")).toHaveCount(0);
  const now = await markerOrder(page);
  expect(now).not.toEqual(was);
  // The pick's own place in the page changed, and it keeps the focus.
  expect(now.indexOf(pick)).not.toBe(was.indexOf(pick));
  expect(await focusedCountry(page)).toBe(pick);
});

test("a decision with dimmed-country reasons ending on Enter moves the markers back and keeps the focus on the pick", async ({
  page,
}) => {
  await openCardsPage(page);
  await show(page, { ask: "realign", escalation: 3 });
  await expect(page.locator(".dm-marker[data-why]").first()).toBeAttached();
  const pick = await tabToAPick(page);
  const was = await markerOrder(page);
  const before = await answers(page);
  await page.keyboard.press("Enter");
  expect(await answers(page)).toBe(before + 1);
  // The answer is taken: no decision waits, so nothing glows, nothing has a reason and the map's own order is back.
  await show(page, { ask: null });
  await expect(page.locator(".dm-marker[data-pick]")).toHaveCount(0);
  await expect(page.locator(".dm-marker[data-why]")).toHaveCount(0);
  expect(await markerOrder(page)).not.toEqual(was);
  // The country just picked keeps the focus.
  expect(await focusedCountry(page)).toBe(pick);
});
