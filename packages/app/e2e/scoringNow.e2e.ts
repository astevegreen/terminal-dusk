// Each region's scoring standing during play (#1101): what it would score if the era scored now. On the whole map every
// region's label shows both sides' points whole and readable; zoomed in deep, the region header says the standing in
// words and is not cut off; and the Details panel lists all six regions with the same words as the header. Checked at
// 844x390 at device scale 2 and 3, at 1280x800 and at 2560x1440 (owner's rule, 3 Dec: test the map zoomed in).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { startOnWholeMap, zoomDeep } from "./deepZoom.ts";
import { openDetails } from "./menu.ts";

const SCREENS = [
  { name: "844x390 at device scale 2", width: 844, height: 390, scale: 2 },
  { name: "844x390 at device scale 3", width: 844, height: 390, scale: 3 },
  { name: "1280x800", width: 1280, height: 800, scale: 1 },
  { name: "2560x1440", width: 2560, height: 1440, scale: 1 },
];
const WORDS = /^LIO .+, \d+ · SAE .+, \d+$/;

/** Every label whose standing is clipped by its own box (a part wider than the room it has), or is not on screen. */
const clipped = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".dm-label")].flatMap((label) => {
      const r = label.getBoundingClientRect();
      const seen = r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth;
      const cut = [...label.querySelectorAll<HTMLElement>(".dm-chip-side, .dm-points")].some(
        (part) => part.scrollWidth > part.clientWidth + 1,
      );
      return seen && !cut ? [] : [label.textContent ?? ""];
    }),
  );

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({ deviceScaleFactor: screen.scale, viewport: { width: screen.width, height: screen.height } });

    test("the whole map's six labels each show both sides' points, whole", async ({ page }) => {
      const area = await startOnWholeMap(page);
      await expect(area.locator(".dm-label-standing")).toHaveCount(6);
      for (const label of await area.locator(".dm-label-standing").all())
        await expect(label.locator(".dm-points")).toHaveCount(2);
      expect(await clipped(page)).toEqual([]);
    });

    test("zoomed in deep, the region header says the standing in words, whole, and Details lists the same", async ({
      page,
    }) => {
      const area = await startOnWholeMap(page);
      await zoomDeep(page, area);
      const header = page.getByRole("navigation", { name: "Region shown" });
      await expect(header).toBeVisible();
      const line = header.locator("[data-current] span");
      await expect(line).toHaveText(WORDS);
      const cutOff = await header
        .locator("[data-current] > *")
        .evaluateAll((parts) => parts.filter((p) => p.scrollWidth > p.clientWidth + 1).map((p) => p.textContent));
      expect(cutOff).toEqual([]);
      const shown = (await header.locator("[data-current] strong").textContent())!;
      const words = (await line.textContent())!;

      await openDetails(page);
      const section = page.getByTestId("scoring-now");
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeInViewport({ ratio: 1 });
      await expect(section.locator("li")).toHaveCount(6);
      await expect(section.locator("li", { hasText: shown })).toContainText(words);
    });
  });
}
