// The game screen on a phone held upright (375x667), found in the phase 3 gate playtest of 28 Oct: a game with no
// map kept a full-size empty map box (#412). Since L1 (#464) an upright phone shows the sideways layout under a
// short "turn your phone sideways" hint, instead of #412's one column.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { questionOf } from "./answer.ts";
import { NO_MAP_PAGE } from "./start.ts";

const box = (locator: Locator): Promise<DOMRect> => locator.evaluate((el) => el.getBoundingClientRect().toJSON());

/**
 * Opens a game against the AI on the page at `url` as LIO and waits for the first decision. A free player's "Play
 * against the AI" opens the Full Game offer (#1103), so on the free home page it is the free game's button.
 */
async function startAt(page: Page, url: string): Promise<void> {
  await page.goto(url);
  const button = url === NO_MAP_PAGE ? "Play against the AI" : "Play the free game: The Thaw (Era 1)";
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
}

/** A game against the AI with no map. */
async function startVsAi(page: Page): Promise<void> {
  await startAt(page, NO_MAP_PAGE);
  await expect(page.getByTestId("map-area")).toContainText("No map in this game");
}

test("at this project's size, a game with no map gives its map box only a line", async ({ page }) => {
  await startVsAi(page);
  expect((await box(page.getByTestId("map-area"))).height).toBeLessThanOrEqual(40);
});

/** The hand shows every card in full: its box does not scroll inside itself (#416). */
async function expectHandUnscrolled(page: Page): Promise<void> {
  const hand = page.getByTestId("hand");
  await expect(hand).toBeVisible();
  const [scrollHeight, clientHeight] = await hand.evaluate((el) => [el.scrollHeight, el.clientHeight] as const);
  expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
}

test("against the AI: the whole hand shows, with no scroll inside the hand box", async ({ page }) => {
  await startVsAi(page);
  await expectHandUnscrolled(page);
  // The app's own game against the AI has the map (#767).
  await startAt(page, "/");
  await expectHandUnscrolled(page);
});

test.describe("on a phone held upright", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  /**
   * The same sideways layout under a short turn-your-phone hint (L1, #464): no page scroll either way, the hint
   * above the status bar, the strip's parts side by side in full, the map and the question on screen (#770), and the
   * bottom edge along the bottom of the
   * map, which fills the screen behind it (L5, #485): the hand strip from its left side to its right (L6, #486; the
   * sheet's tab row left it in L10, #490). With no map, the map's one line sits above the strip instead.
   */
  async function checkUpright(page: Page, hasMap: boolean): Promise<void> {
    const fits = await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= window.innerWidth &&
        document.documentElement.scrollHeight <= window.innerHeight,
    );
    expect(fits).toBe(true);
    const hint = page.getByText("Turn your phone sideways to play.");
    await expect(hint).toBeVisible();
    expect((await box(hint)).bottom).toBeLessThanOrEqual((await box(page.getByTestId("status-bar"))).top);
    for (const id of ["status-bar", "map-area", "prompt"]) await expect(page.getByTestId(id)).toBeInViewport();
    // The strip's parts all show in full, left to right, none over another.
    let right = 0;
    const strip = [".game-menu-button", '.side-chip[data-side="lio"]', ".game-status", ".track-score", ".track-tech"];
    for (const selector of [...strip, ".track-escalation", '.side-chip[data-side="sae"]']) {
      const part = page.locator(`.game-top ${selector}`);
      if ((await part.count()) === 0) continue;
      await expect(part, selector).toBeInViewport({ ratio: 1 });
      const b = await box(part);
      expect(b.left, selector).toBeGreaterThanOrEqual(right - 0.5);
      right = b.right;
    }
    const map = await box(page.getByTestId("map-area"));
    const hand = await box(page.getByTestId("hand"));
    if (hasMap) {
      expect(hand.left).toBeCloseTo(map.left, 0);
      expect(hand.right).toBeCloseTo(map.right, 0);
      expect(hand.bottom).toBeCloseTo(map.bottom, 0);
    } else expect(hand.top).toBeGreaterThanOrEqual(map.bottom);
  }

  test("test mode: the hint above the same layout, and the map keeps room for itself", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Test mode" }).click();
    await expect(questionOf(page)).toBeVisible();
    await checkUpright(page, true);
    await expectHandUnscrolled(page);
    expect((await box(page.getByTestId("map-area"))).height).toBeGreaterThanOrEqual(150);
  });

  test("against the AI: the hint above the same layout, and the map keeps room for itself", async ({ page }) => {
    await startAt(page, "/");
    await checkUpright(page, true);
    await expectHandUnscrolled(page);
    expect((await box(page.getByTestId("map-area"))).height).toBeGreaterThanOrEqual(150);
  });

  test("against the AI: the hint above the same layout, and the map box with no map takes only a line", async ({
    page,
  }) => {
    await startVsAi(page);
    await checkUpright(page, false);
    await expectHandUnscrolled(page);
    expect((await box(page.getByTestId("map-area"))).height).toBeLessThanOrEqual(40);
  });
});
