// Shared by the map's browser tests that zoom with the mouse wheel (mouseZoom.e2e.ts, quieterMap.e2e.ts).
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { mapForm } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

/** The middle of an element on screen. */
export const centre = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const b = (await locator.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Wheels in over the middle of the map until it is as close as it goes, and waits for the view to settle. */
export async function zoomDeep(page: Page, area: Locator): Promise<void> {
  const at = await centre(area.locator(".dm-view"));
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -400); // NOSONAR: await in a loop, one wheel step after another
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  await expect.poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange)).toBe("");
}

/** The six-region game on its whole map, once the view has settled there. */
export async function startOnWholeMap(page: Page): Promise<Locator> {
  const area = await startSixRegionGame(page, 1);
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  return area;
}
