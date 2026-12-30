// The mouse wheel over a lasting chip that lies on the map zooms the map round the pointer, as beside the chip
// (#1305): on a large screen the chips stand in the map's bottom left corner. The list "+N more" opens keeps the wheel
// for itself. On the notes page (notes/notes.tsx).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { centre } from "./deepZoom.ts";
import { MOST } from "./chipsRow.ts";
import type { NotesPage } from "./notes/notes.tsx";

/** The drawn map's zoom now. */
const scale = (page: Page): Promise<number> =>
  page.locator(".dm-world").evaluate((el) => Number((el as HTMLElement).style.getPropertyValue("--dm-scale")));

test.use({ viewport: { width: 1280, height: 800 } });

test("the wheel over a lasting chip zooms the map in and out, and over the open list it does not", async ({ page }) => {
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  const inForce = MOST[2]!;
  await page.evaluate((all) => (window as unknown as { notesPage: NotesPage }).notesPage.setInForce(all), inForce);
  const chip = page.locator(".lasting-chip").first();
  await expect(chip).toBeVisible();
  const at = await centre(chip);
  // The chip, not the map, is what lies under the pointer.
  expect(
    await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".lasting-chip") !== null, at),
  ).toBe(true);
  const whole = await scale(page);
  const under = (): Promise<{ x: number; y: number }> =>
    page.locator(".dm-world").evaluate((el, p) => {
      const r = el.getBoundingClientRect();
      const zoom = Number((el as HTMLElement).style.getPropertyValue("--dm-scale"));
      return { x: (p.x - r.left) / zoom, y: (p.y - r.top) / zoom };
    }, at);
  const place = await under();
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -400);
  await expect.poll(() => scale(page)).toBeGreaterThan(whole * 1.5);
  // Round the pointer: what was under it is still about there (the map's edges may hold it a little).
  const now = await under();
  expect(Math.hypot(now.x - place.x, now.y - place.y)).toBeLessThan(40);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => scale(page)).toBeCloseTo(whole, 3);

  await page.locator(".lasting-more").click();
  const list = await centre(page.locator(".lasting-list > ul"));
  await page.mouse.move(list.x, list.y);
  await page.mouse.wheel(0, -400);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  expect(await scale(page)).toBeCloseTo(whole, 3);
});
