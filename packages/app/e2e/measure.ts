// Shared measurements for the Playwright smoke tests of the map-first screen (not a test file: only *.e2e.ts files
// are tests). Moved here from landscape.e2e.ts when L10 (#490) needed them too.
import { expect } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { pageSize } from "./start.ts";

export const box = (locator: Locator): Promise<DOMRect> =>
  locator.evaluate((el) => el.getBoundingClientRect().toJSON());

export async function expectNoPageScroll(page: Page): Promise<void> {
  const viewport = page.viewportSize()!;
  const size = await pageSize(page);
  expect(size.height).toBeLessThanOrEqual(viewport.height);
  expect(size.width).toBeLessThanOrEqual(viewport.width);
}

/** The alpha of an element's background colour: below 1 means the map shows through it. */
export const backgroundAlpha = (locator: Locator): Promise<number> =>
  locator.evaluate((el) => {
    const parts = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor)?.[1]?.split(/[\s,/]+/) ?? [];
    return parts.length === 4 ? Number(parts[3]) : 1;
  });

/**
 * Waits until no country is pulsing. The countries of the rival's last move pulse for a moment (markers.css, dm-pulse),
 * drawn up to 1.15 times their size, and stay outlined until the player acts; a test that measures how far apart the
 * countries stand asks about their resting size.
 */
export const pulsesDone = (page: Page): Promise<void> =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (a) => a instanceof CSSAnimation && a.animationName.startsWith("dm-pulse") && a.playState === "running",
            ).length,
      ),
    )
    .toBe(0);

/** The map's countries and region names covered by something outside the map: a country at its marker's centre, a
 *  region at its name's first and last letters. */
export const coveredOnMap = (page: Page, panelTestId?: string): Promise<string[]> =>
  page.evaluate((panelId) => {
    const view = document.querySelector(".dm-view")!;
    // Points under a panel that sits over the map on purpose (the game over panel) are excused; every other is checked.
    const panel =
      panelId === undefined ? null : document.querySelector(`[data-testid="${panelId}"]`)?.getBoundingClientRect();
    const shown = (x: number, y: number): boolean => {
      if (panel && x >= panel.left && x <= panel.right && y >= panel.top && y <= panel.bottom) return true;
      const hit = document.elementFromPoint(x, y);
      return hit !== null && view.contains(hit);
    };
    const covered: string[] = [];
    for (const el of document.querySelectorAll(".dm-marker")) {
      const r = el.getBoundingClientRect();
      if (!shown(r.left + r.width / 2, r.top + r.height / 2)) covered.push(el.textContent ?? "");
    }
    for (const el of document.querySelectorAll(".dm-label-name")) {
      const name = document.createRange();
      name.selectNodeContents(el);
      const r = name.getClientRects()[0]!;
      const y = r.top + r.height / 2;
      if (!shown(r.left + 2, y) || !shown(r.right - 2, y)) covered.push(el.textContent ?? "");
    }
    return covered;
  }, panelTestId);

/** A panel is whole on the screen, nothing in it scrolls, and each of its buttons is a full 44 px tap. */
export async function expectFits(page: Page, panel: Locator): Promise<void> {
  const size = page.viewportSize()!;
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  expect(
    await panel.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  const heights = await panel
    .getByRole("button")
    .evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(0);
  expect(
    heights.filter((h) => h < 44),
    "buttons shorter than 44 px",
  ).toEqual([]);
}

/** Every visible button and menu is at least a tap target (44 px) tall and wide (#495). Names any that is not. */
export async function expectTapTargets(page: Page): Promise<void> {
  const sizes = await page.locator("button:visible, summary:visible").evaluateAll((all) =>
    all.map((b) => {
      const r = b.getBoundingClientRect();
      const name = b.getAttribute("aria-label") ?? b.textContent ?? "";
      return { name: name.trim().slice(0, 40), width: r.width, height: r.height };
    }),
  );
  expect(sizes.length).toBeGreaterThan(0);
  const small = sizes.filter((s) => s.width < 44 || s.height < 44);
  expect(small, "buttons smaller than 44 x 44 px").toEqual([]);
}

/** Saves a screenshot of the page in the test's output folder as `<prefix>-<name>-<width>.png` and attaches it. */
export async function shoot(page: Page, testInfo: TestInfo, prefix: string, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`${prefix}-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}
