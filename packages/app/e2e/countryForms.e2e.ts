// Country plaques and badges (#772) in the six-region game against the AI, at 844x390 and 1280x800, outside any
// decision that asks for a country: which form shows on the whole map and zoomed into a region; every country's tap
// target at least 44 px each way; a badge on the whole map zooms into its region, and any other country opens its
// details box; the box closes with Escape, a tap outside it, or another thing opening, and Escape and a tap outside
// put focus back on its country, while another thing opening keeps its own; and a drag or a pinch renders nothing in
// React, while the form switches once it ends. Screenshots of each size, whole map and zoomed, are attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expectTapTargets } from "./measure.ts";
import { mapForm, tapMiddle, tapRegion } from "./mapTaps.ts";
import { detailsItem, menuButton } from "./menu.ts";
import { startSixRegionGame } from "./start.ts";

const phone = (page: Page): boolean => page.viewportSize()!.width < 1000;
const marker = (page: Page, country: string): Locator =>
  page.getByTestId("map-area").locator(`.dm-marker[data-country="${country}"]`);
const detailsOf = (page: Page, name: string): Locator => page.getByTestId("map-area").getByRole("dialog", { name });

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`772-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

/** Starts the game and shows the whole map, with nothing over it. */
async function startWhole(page: Page): Promise<Locator> {
  const map = await startSixRegionGame(page);
  await expect(page.getByRole("dialog", { name: "Game details" })).toBeHidden();
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  return map;
}

/** Every country's tap target: none under 44 px either way. */
async function smallTargets(page: Page): Promise<string[]> {
  return page
    .getByTestId("map-area")
    .locator(".dm-marker button")
    .evaluateAll((buttons) =>
      buttons
        .map((b) => [b.closest<HTMLElement>(".dm-marker")!.dataset["country"]!, b.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width < 44 || r.height < 44)
        .map(([id, r]) => `${id} ${r.width}x${r.height}`),
    );
}

test("the whole map shows plaques at 1280x800 and badges at 844x390; zoomed in, Europe shows plaques and East and South Asia and the Americas badges", async ({
  page,
}, testInfo) => {
  await startWhole(page);
  const shown = async (): Promise<string> => (await mapForm(page)).form;
  if (!phone(page)) {
    expect(await shown()).toBe("plaque");
    await expect(page.locator(".dm-marker .dm-plaque:visible")).toHaveCount(42);
    await expect(page.locator(".dm-marker .dm-badge:visible")).toHaveCount(0);
    await shoot(page, testInfo, "whole");
    return;
  }
  expect(await shown()).toBe("badge");
  await expect(page.locator(".dm-marker .dm-badge:visible")).toHaveCount(42);
  await expect(page.locator(".dm-marker .dm-plaque:visible")).toHaveCount(0);
  await shoot(page, testInfo, "whole");
  for (const [region, form] of [
    ["Europe", "plaque"],
    ["East and South Asia", "badge"],
    ["The Americas", "badge"],
  ] as const) {
    await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
    await tapRegion(page, region);
    await expect.poll(shown, region).toBe(form);
    if (region === "Europe") await shoot(page, testInfo, "europe");
  }
});

test("a resize on the whole map, between 844x390 and 1280x800, stays on the whole map and asks the form again", async ({
  page,
}) => {
  await startWhole(page);
  const start = page.viewportSize()!;
  const other = phone(page) ? { width: 1280, height: 800 } : { width: 844, height: 390 };
  for (const size of [other, start]) {
    await page.setViewportSize(size);
    const expected = size.width < 1000 ? "badge" : "plaque";
    await expect
      .poll(async () => mapForm(page), `${size.width}x${size.height}`)
      .toEqual({ form: expected, whole: true });
  }
});

test("on a phone held upright (375x667) the whole map hides the region names, too small to tap, and they show again held sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const map = await startWhole(page);
  const names = map.locator(".dm-region");
  await expect(names).toHaveCount(6);
  for (const name of await names.all()) await expect(name).toBeHidden();
  await expectTapTargets(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  for (const name of await names.all()) await expect(name).toBeVisible();
  await expectTapTargets(page);
});

test("every country's tap target is at least 44 px each way, whole map and zoomed in", async ({ page }) => {
  await startWhole(page);
  expect(await smallTargets(page)).toEqual([]);
  await tapRegion(page, "Europe");
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  expect(await smallTargets(page)).toEqual([]);
});

/** Every plaque on screen whose name line or numbers reach past the plaque's own box. */
const spilledPlaques = (page: Page): Promise<string[]> =>
  page.locator(".dm-marker .dm-plaque:visible").evaluateAll((plaques) =>
    plaques.flatMap((plaque) => {
      const p = plaque.getBoundingClientRect();
      const out = [...plaque.children].some((row) => {
        const r = row.getBoundingClientRect();
        return r.top < p.top - 0.5 || r.bottom > p.bottom + 0.5 || r.left < p.left - 0.5 || r.right > p.right + 0.5;
      });
      return out ? [plaque.closest<HTMLElement>(".dm-marker")!.dataset["country"]!] : [];
    }),
  );

test("a plaque holds its name, as tall as its letters, and its numbers inside it, whole map and zoomed in (#785)", async ({
  page,
}) => {
  await startWhole(page);
  if (phone(page)) await tapRegion(page, "Europe");
  await expect(page.locator(".dm-marker .dm-plaque:visible").first()).toBeVisible();
  expect(await spilledPlaques(page)).toEqual([]);
  // The name's letters fit its line: its scroll height is its height (#785, the plaques' text).
  const tall = await page
    .locator(".dm-marker .dm-name:visible")
    .evaluateAll((names) => names.filter((n) => n.scrollHeight > n.clientHeight).map((n) => n.textContent));
  expect(tall).toEqual([]);
});

test("outside a decision, a badge on the whole map zooms into its region, and any other country opens its details", async ({
  page,
}) => {
  await startWhole(page);
  const germany = marker(page, "germany");
  const name = (await germany.getAttribute("title"))!;
  if (phone(page)) {
    // A badge on the whole map: the tap zooms into Europe and opens nothing.
    await tapMiddle(page, germany);
    await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
    await expect(detailsOf(page, name)).toBeHidden();
    expect((await mapForm(page)).form).toBe("plaque");
  }
  // A plaque, on the desktop's whole map or zoomed in: its details box opens beside it and says it in words.
  const view = await page.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform);
  await tapMiddle(page, germany);
  const details = detailsOf(page, name);
  await expect(details).toBeVisible();
  await expect(details).toContainText("Europe");
  await expect(details).toContainText(/Stability\s*\d/);
  await expect(details).toBeInViewport();
  // Opening details moves nothing.
  expect(await page.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform)).toBe(view);
});

test("a badge in the Americas, whose region is the drawing's full height, zooms in too, and then a tap opens its details", async ({
  page,
}) => {
  await startWhole(page);
  const canada = marker(page, "canada");
  const name = (await canada.getAttribute("title"))!;
  // On the phone, a badge: the first tap zooms in. On the desktop, a plaque: the one tap below opens its details.
  if (phone(page)) {
    await tapMiddle(page, canada);
    await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
    await expect(detailsOf(page, name)).toBeHidden();
  }
  await tapMiddle(page, canada);
  await expect(detailsOf(page, name)).toBeVisible();
});

test("the details box closes with Escape, a tap outside it, or another thing opening, and focus goes back to its country", async ({
  page,
}) => {
  await startWhole(page);
  if (phone(page)) await tapRegion(page, "Europe");
  const france = marker(page, "france");
  const name = (await france.getAttribute("title"))!;
  const details = detailsOf(page, name);
  const button = france.getByRole("button");

  await tapMiddle(page, france);
  await expect(details).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await expect(button).toBeFocused();

  await tapMiddle(page, france);
  await expect(details).toBeVisible();
  await page.getByTestId("status-bar").click();
  await expect(details).toBeHidden();
  await expect(button).toBeFocused();

  // Another thing opening (openOne, principle 5), from the keyboard so no tap outside closes the box first: the
  // Details panel takes over, the box is gone, and focus stays with the panel's side, not the country.
  await tapMiddle(page, france);
  await expect(details).toBeVisible();
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(details).toBeHidden();
  await detailsItem(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Game details" })).toBeVisible();
  await expect(details).toBeHidden();
  await expect(button).not.toBeFocused();
});

declare global {
  interface Window {
    commits: number;
    forms: string[];
  }
}

/** Counts React's commits through the hook its developer tools use, from before the page's own scripts run. */
async function countCommits(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.commits = 0;
    const hook = {
      supportsFiber: true,
      renderers: new Map(),
      inject: () => 1,
      onCommitFiberRoot: () => {
        window.commits++;
      },
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      checkDCE: () => {},
    };
    Object.defineProperty(window, "__REACT_DEVTOOLS_GLOBAL_HOOK__", { value: hook, configurable: true });
  });
}

/** Records each form the wrapper switches to, from now on. */
const watchForms = (page: Page): Promise<void> =>
  page.locator(".dm-world").evaluate((world) => {
    window.forms = [];
    new MutationObserver(() => window.forms.push((world as HTMLElement).dataset["form"]!)).observe(world, {
      attributes: true,
      attributeFilter: ["data-form"],
    });
  });

/** Sends touch pointer events to the map area: `steps` of [type, finger, x, y]. */
const touch = (page: Page, steps: [string, number, number, number][]): Promise<void> =>
  page.locator(".dm-view").evaluate((view, all) => {
    for (const [type, pointerId, clientX, clientY] of all)
      view.dispatchEvent(
        new PointerEvent(type, {
          pointerId,
          pointerType: "touch",
          isPrimary: pointerId === 11,
          clientX,
          clientY,
          bubbles: true,
        }),
      );
  }, steps);

test("a pinch or a drag renders nothing in React, and the form switches only once it ends", async ({ page }) => {
  await countCommits(page);
  await startWhole(page);
  const before = (await mapForm(page)).form;
  await watchForms(page);
  const scale = (): Promise<number> =>
    page
      .locator(".dm-world")
      .evaluate((el) => Number(/scale\(([\d.e-]+)\)/.exec((el as HTMLElement).style.transform)![1]));
  const startScale = await scale();
  const commits = await page.evaluate(() => window.commits);
  expect(commits).toBeGreaterThan(0);

  // Two fingers on Europe spread from 40 to 280 px apart: the map zooms in sevenfold or to its limit.
  const europe = (await page
    .getByTestId("map-area")
    .getByRole("button", { name: "Europe", exact: true })
    .boundingBox())!;
  const c = { x: europe.x + europe.width / 2, y: europe.y + europe.height / 2 };
  await touch(page, [
    ["pointerdown", 11, c.x - 20, c.y],
    ["pointerdown", 12, c.x + 20, c.y],
  ]);
  for (let step = 1; step <= 6; step++)
    await touch(page, [
      ["pointermove", 11, c.x - 20 - step * 20, c.y],
      ["pointermove", 12, c.x + 20 + step * 20, c.y],
    ]);
  expect(await scale()).toBeGreaterThan(startScale * 2);
  // Mid-pinch: no React render, and the form is the one drawn before it.
  expect(await page.evaluate(() => [window.commits, window.forms])).toEqual([commits, []]);
  await touch(page, [["pointerup", 12, c.x + 140, c.y]]);
  expect(await page.evaluate(() => window.forms)).toEqual([]);
  await touch(page, [["pointerup", 11, c.x - 140, c.y]]);
  // Once it ends: the form for the new view, still with no React render.
  const after = (await mapForm(page)).form;
  expect(after).toBe("plaque");
  expect(await page.evaluate(() => window.commits)).toBe(commits);
  if (before !== after) expect(await page.evaluate(() => window.forms)).toEqual([after]);

  // A drag: the map moves, and nothing renders, during it or after.
  const area = (await page.locator(".dm-view").boundingBox())!;
  const from = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
  const moved = await page.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform);
  await touch(page, [["pointerdown", 11, from.x, from.y]]);
  for (let step = 1; step <= 6; step++) await touch(page, [["pointermove", 11, from.x + step * 15, from.y + step * 4]]);
  expect(await page.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(moved);
  expect(await page.evaluate(() => window.commits)).toBe(commits);
  await touch(page, [["pointerup", 11, from.x + 90, from.y + 24]]);
  expect(await page.evaluate(() => window.commits)).toBe(commits);
});
