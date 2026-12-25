// Where the lasting-effect chips stand (#1038): they lie over no country's tap target and no part of the region header,
// at 844x390 (screen density 2 and 3), 1280x800 and 2560x1440, with the whole map showing, with each region zoomed in
// and with the map wheeled all the way in; they keep their 44 px size and tap-to-open (#892). On the real game view
// (e2e/notes/), with the three chips of the first frame and the lasting marker's, and the rival's move summary.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { wheelToDeepest } from "./deepZoom.ts";
import { playFrozenDeck } from "./frozenDeck.ts";
import { tapRegion } from "./mapTaps.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";
import type { SweepSize } from "./sweepSizes.ts";

/** Opens the notes page at `size` with the three chips showing (two changes in force and a lasting marker). */
async function chipsPage(browser: Parameters<typeof sizedPage>[0], baseURL: string, size: SweepSize): Promise<Page> {
  const page = await sizedPage(browser, baseURL, size);
  // The frozen deck (#1106): the chips take the names of the seeded hand's first two cards, so a card change would
  // otherwise make the row wider or narrower.
  const wasServed = await playFrozenDeck(page);
  await page.addInitScript(() => localStorage.setItem("move.speed", "normal"));
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  wasServed();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.setMarker());
  await expect(page.locator(".lasting-chip")).toHaveCount(3);
  // The marker chip's pulse ends and the chip is drawn again: wait for the row to settle.
  await expect(page.locator(".lasting-chip[data-beat]")).toHaveCount(0);
  return page;
}

/**
 * The countries on the map's view whose tap target's middle lies inside a chip's box. The map's picture goes on under
 * the status strip and the other bars, so a neighbouring region's country can lie under any of them (the picture must
 * cover the view, clampView): those are not on the view, and the chips' row on a phone is outside it.
 */
const underChips = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const chips = [...document.querySelectorAll(".lasting-chip")].map((c) => c.getBoundingClientRect());
    const view = document.querySelector(".dm-view")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>(".dm-marker")].flatMap((marker) => {
      const r = (marker.querySelector("button") ?? marker).getBoundingClientRect();
      if (r.width === 0) return [];
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      if (x < view.left || x > view.right || y < view.top || y > view.bottom) return [];
      return chips.some((c) => x > c.left && x < c.right && y > c.top && y < c.bottom)
        ? [marker.dataset["country"] ?? "?"]
        : [];
    });
  });

for (const size of SWEEP_SIZES) {
  test(`no country's tap target has its middle under a lasting chip, whole map, each region and all the way in, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const page = await chipsPage(browser, baseURL!, size);
    const area = page.getByTestId("map-area");
    await expect.poll(() => underChips(page), { message: "whole map" }).toEqual([]);
    await tapRegion(page, "Europe");
    await expect(area.getByRole("button", { name: "Next region" })).toBeVisible();
    for (let n = 0; n < 6; n++) {
      await expect
        .poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange))
        .toBe(""); // NOSONAR: one region after another
      await expect.poll(() => underChips(page), { message: `region ${n}` }).toEqual([]); // NOSONAR
      await area.getByRole("button", { name: "Next region" }).click(); // NOSONAR
    }
    const view = (await area.locator(".dm-view").boundingBox())!;
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.1, y: 0.9 },
      { x: 0.9, y: 0.1 },
    ]) {
      await area.getByRole("button", { name: "Whole map", exact: true }).click(); // NOSONAR
      await wheelToDeepest(page, area, { x: view.x + view.width * at.x, y: view.y + view.height * at.y }); // NOSONAR
      await expect.poll(() => underChips(page), { message: `all the way in at ${at.x}, ${at.y}` }).toEqual([]); // NOSONAR
    }
    await page.context().close();
  });
}

for (const size of SWEEP_SIZES.slice(0, 2)) {
  test(`the chips cover neither the region header's name nor its Next region arrow, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await chipsPage(browser, baseURL!, size);
    await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
    await expect(page.getByTestId("move-summary")).toBeVisible();
    await tapRegion(page, "Europe");
    const area = page.getByTestId("map-area");
    await expect(area.getByRole("button", { name: "Next region" })).toBeVisible();
    for (let n = 0; n < 6; n++) {
      await expect
        .poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange))
        .toBe(""); // NOSONAR
      const covered = await page.evaluate(() => {
        const chips = [...document.querySelectorAll(".lasting-chip")].map((c) => c.getBoundingClientRect());
        const parts = [...document.querySelectorAll(".dm-header [data-current], .dm-header button")]
          .map((p) => p.getBoundingClientRect())
          .filter((p) => p.width > 0);
        return parts.filter((p) =>
          chips.some((c) => p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top),
        ).length;
      });
      expect(covered, `region ${n}`).toBe(0);
      await area.getByRole("button", { name: "Next region" }).click(); // NOSONAR
    }
    await page.context().close();
  });
}

test("on a phone the chips and the move's summary share their row: neither lies over the other or over the map", async ({
  browser,
  baseURL,
}) => {
  const page = await chipsPage(browser, baseURL!, SWEEP_SIZES[0]!);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
  const summary = page.getByTestId("move-summary");
  await expect(summary).toBeVisible();
  const line = (await summary.boundingBox())!;
  const map = (await page.locator(".dm").boundingBox())!;
  expect(line.height).toBeGreaterThanOrEqual(44);
  expect(line.y + line.height).toBeLessThanOrEqual(map.y + 1);
  const chips = await page
    .locator(".lasting-chip")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(chips).toHaveLength(3);
  for (const chip of chips) {
    expect(chip.height).toBeGreaterThanOrEqual(44);
    expect(chip.bottom).toBeLessThanOrEqual(map.y + 1);
    expect(chip.left).toBeGreaterThanOrEqual(line.x + line.width);
  }
  await page.context().close();
});

test("the chips keep their 44 px size and a tap opens the card, on a phone and a large screen", async ({
  browser,
  baseURL,
}) => {
  for (const size of [SWEEP_SIZES[1]!, SWEEP_SIZES[2]!]) {
    const page = await chipsPage(browser, baseURL!, size); // NOSONAR: one size after another
    const chips = page.locator(".lasting-chip");
    for (const b of await chips.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(b.height, size.name).toBeGreaterThanOrEqual(44);
      expect(b.width, size.name).toBeGreaterThanOrEqual(44);
    }
    // The status strip's own parts keep their sides: the chips' row does not push them or lie over them.
    const strip = (await page.locator(".game-top").boundingBox())!;
    for (const b of await chips.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON())))
      expect(b.top < strip.y + strip.height && b.bottom > strip.y, size.name).toBe(false);
    const marker = page.locator('.lasting-chip[data-marker="union founded"]');
    await marker.click(); // NOSONAR
    await expect(page.getByRole("dialog", { name: firstDeckCardName("e1-lio-001") })).toBeVisible(); // NOSONAR
    await page.context().close(); // NOSONAR
  }
});
