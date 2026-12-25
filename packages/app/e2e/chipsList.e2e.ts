// "+N more" at the end of the lasting chips' row (#1106) opens the list of every change in force, on a phone and a large
// screen: whole on the screen and clear of the hand strip and of the row, each change a 44 px tap that opens its card,
// the last one reached by scrolling inside the list. The game goes on beside it, and it closes on a second tap, Close,
// Escape, a tap outside, a new decision, and when every chip fits the row again.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { NOTES_TAP_GUARD_MS } from "../src/game/map/notesWatch.ts";
import { MOST, countOf, putBeside, rowPage, setInForce } from "./chipsRow.ts";
import { box, shoot } from "./measure.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES } from "./sweepSizes.ts";

const more = (page: Page) => page.getByTestId("lasting-more");
const list = (page: Page) => page.getByRole("dialog", { name: "Lasting changes" });
const most = MOST[2]!;
const total = countOf(most);

/** Waits out the moment in which a tap on something new over the map is ignored (notesWatch.ts): the page's own clock
 *  past the guard, as lastingNotes.e2e.ts waits for the summary. */
async function tappable(page: Page): Promise<void> {
  const at = await page.evaluate(() => performance.now());
  await page.waitForFunction((until) => performance.now() > until, at + NOTES_TAP_GUARD_MS + 16);
}

async function openList(page: Page): Promise<void> {
  await expect(more(page)).toBeVisible();
  await tappable(page);
  await more(page).click();
  await expect(list(page)).toBeVisible();
  await tappable(page);
}

for (const size of [SWEEP_SIZES[1]!, SWEEP_SIZES[2]!, SWEEP_SIZES[3]!]) {
  test(`"+N more" opens a list of every change, each a whole tap that opens its card, at ${size.name}`, async ({
    browser,
    baseURL,
  }, testInfo) => {
    const page = await rowPage(browser, baseURL!, size, most);
    await expect(more(page)).toHaveAccessibleName(/^\+\d+ more lasting changes out of sight\. Show them all$/);
    await openList(page);
    await shoot(page, testInfo, `list-${size.name}`, "open");
    const [open, row, strip] = [
      await box(list(page)),
      await box(page.locator(".lasting-chips")),
      await box(page.locator(".game-strip")),
    ];
    const viewport = page.viewportSize()!;
    expect(open.left).toBeGreaterThanOrEqual(0);
    expect(open.right).toBeLessThanOrEqual(viewport.width);
    expect(open.top).toBeGreaterThanOrEqual((await box(page.locator(".game-top"))).bottom - 1);
    expect(open.bottom).toBeLessThanOrEqual(strip.top + 1);
    expect(open.bottom <= row.top + 1 || open.top >= row.bottom - 1, "clear of the row").toBe(true);
    const entries = list(page).locator(".lasting-entry");
    await expect(entries).toHaveCount(total);
    for (const entry of await entries.all()) {
      await entry.scrollIntoViewIfNeeded(); // NOSONAR: one entry after another
      const b = await box(entry); // NOSONAR
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.top >= open.top && b.bottom <= open.bottom + 1, "scrolled into the list").toBe(true);
      const cut = await entry.evaluate((el) => el.scrollWidth > el.clientWidth + 1); // NOSONAR
      expect(cut, "its words are whole").toBe(false);
    }
    await entries.last().click();
    await expect(list(page)).toBeHidden();
    await expect(page.locator(".game-lifted:not([hidden])")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".game-lifted:not([hidden])")).toHaveCount(0);
    await expect(more(page)).toBeFocused();
    await page.context().close();
  });

  test(`the list closes on a second tap, Close, Escape and a tap on the map beside it, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await rowPage(browser, baseURL!, size, most);
    await openList(page);
    await more(page).click();
    await expect(list(page)).toBeHidden();
    await openList(page);
    await list(page).getByRole("button", { name: "Close" }).click();
    await expect(list(page)).toBeHidden();
    await expect(more(page)).toBeFocused();
    // By keyboard: the list opens, Tab goes into it, Escape gives the keyboard back.
    await page.keyboard.press("Enter");
    await expect(list(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(list(page).getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list(page)).toBeHidden();
    await expect(more(page)).toBeFocused();
    await openList(page);
    const view = await box(page.locator(".dm-view"));
    const open = await box(list(page));
    const beside = open.left - view.left > 60 ? view.left + 20 : view.right - 20;
    await page.mouse.click(beside, view.top + view.height * 0.7);
    await expect(list(page)).toBeHidden();
    await page.context().close();
  });
}

test("the open list stays on the screen, its words whole, in small windows with other things up beside the row", async ({
  browser,
  baseURL,
}) => {
  for (const [width, height, ...beside] of [
    [740, 360, "scoring"],
    [844, 390, "scoring"],
    [1200, 560, "tab"],
    [1280, 600, "tab", "answers"],
    [1280, 600, "scoring"],
    [1366, 768, "tab", "log", "scoring"],
  ] as const) {
    const name = `${width}x${height} with ${beside.join(" and ")}`;
    const page = await rowPage(browser, baseURL!, { name, width, height, scale: 1 }, most); // NOSONAR: one after another
    await putBeside(page, beside); // NOSONAR
    await openList(page); // NOSONAR
    const open = await box(list(page)); // NOSONAR
    expect(open.left, name).toBeGreaterThanOrEqual(0);
    expect(open.right, name).toBeLessThanOrEqual(width);
    expect(open.top, name).toBeGreaterThanOrEqual((await box(page.locator(".game-prompt"))).bottom - 1); // NOSONAR
    expect(open.bottom, name).toBeLessThanOrEqual((await box(page.locator(".game-strip"))).top + 1); // NOSONAR
    const cut = await list(page)
      .locator(".lasting-entry")
      .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent)); // NOSONAR
    expect(cut, name).toEqual([]);
    await page.context().close(); // NOSONAR
  }
});

test("the list closes when a new decision waits, and when every chip fits the row again", async ({
  browser,
  baseURL,
}) => {
  const page = await rowPage(browser, baseURL!, SWEEP_SIZES[0]!, most);
  await openList(page);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
  await expect(list(page)).toBeHidden();
  await expect(more(page)).toBeVisible();
  await setInForce(page, most);
  await openList(page);
  await setInForce(page, { ...most, triggers: [], markers: [] });
  await expect(list(page)).toBeHidden();
  await expect(more(page)).toBeHidden();
  await expect(page.locator(".lasting-chip")).toHaveCount(3);
  await expect(page.locator(".lasting-chip").last()).toBeFocused();
  await page.context().close();
});
