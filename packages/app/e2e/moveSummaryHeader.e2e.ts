// The rival's move summary and the region header together (#892, #773): zoomed in, the header spans the top of the map,
// and the summary line and the lasting chips under it stand below the header, so both read whole. On the whole map
// (no header) the summary stays at the top of the map. At 844x390 (at density 2 and 3), 1280x800, 2560x1440 and
// held upright at 390x844,
// zoomed as deep as the map goes, on the real game view (e2e/notes/).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { zoomDeep } from "./deepZoom.ts";
import { box, shoot } from "./measure.ts";
import type { NotesPage } from "./notes/notes.tsx";

async function summaryShown(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("move.speed", "normal"));
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
  await expect(page.getByTestId("move-summary")).toBeVisible();
  await expect(page.getByTestId("beat-line")).toHaveCount(0);
}

type Box = { left: number; right: number; top: number; bottom: number };
const apart = (a: Box, b: Box): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;

async function expectBelowHeader(page: Page): Promise<void> {
  const area = page.getByTestId("map-area");
  const header = area.locator(".dm-header");
  await expect(header).toBeVisible();
  const head = await box(header);
  const summary = await box(page.getByTestId("move-summary"));
  expect(apart(summary, head), `summary ${JSON.stringify(summary)} clear of header ${JSON.stringify(head)}`).toBe(true);
  expect(summary.top).toBeGreaterThanOrEqual(head.bottom);
  expect(summary.right).toBeLessThanOrEqual(page.viewportSize()!.width);
  // The summary's text is whole: nothing in it is cut off.
  expect(await page.getByTestId("move-summary").evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  for (const chip of await page.locator(".lasting-chip").all()) expect(apart(await box(chip), head)).toBe(true);
}

for (const density of [2, 3]) {
  test.describe(`at density ${density}`, () => {
    test.use({ deviceScaleFactor: density });
    test("zoomed in as deep as the map goes, the summary stands below the region header", async ({
      page,
    }, testInfo) => {
      await summaryShown(page);
      await zoomDeep(page, page.getByTestId("map-area"));
      await expectBelowHeader(page);
      await shoot(page, testInfo, "summary-header", `deep-${density}x`);
    });
  });
}

test.describe("at 2560x1440", () => {
  test.use({ viewport: { width: 2560, height: 1440 } });
  test("zoomed in, the summary stands below the region header", async ({ page }, testInfo) => {
    await summaryShown(page);
    await zoomDeep(page, page.getByTestId("map-area"));
    await expectBelowHeader(page);
    await shoot(page, testInfo, "summary-header", "deep-2560");
  });
});

test.describe("on a phone held upright, 390x844 at density 3", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  test("zoomed in, the summary stands below the region header under the map tools", async ({ page }, testInfo) => {
    await summaryShown(page);
    await zoomDeep(page, page.getByTestId("map-area"));
    await expectBelowHeader(page);
    await shoot(page, testInfo, "summary-header", "deep-upright");
  });
});

test("on the whole map, with no header, the summary stays at the top of the map, as before", async ({ page }) => {
  await summaryShown(page);
  const area = page.getByTestId("map-area");
  await expect(area.locator(".dm-world")).toHaveAttribute("data-whole", "true");
  await expect(area.locator(".dm-header")).toBeHidden();
  const summary = await box(page.getByTestId("move-summary"));
  // The header is hidden, not removed: the summary stands level with where it would be, not pushed down below it.
  const head = await box(area.locator(".dm-header"));
  const strip = await box(page.locator(".game-top"));
  expect(summary.top).toBeGreaterThanOrEqual(strip.bottom - 1);
  expect(summary.top).toBeLessThan(head.bottom);
});
