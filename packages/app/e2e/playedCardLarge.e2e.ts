// The card being played, large (#891, step 6 of #883), at 844x390 and 1280x800, on the real game view (e2e/moves/): SAE
// plays the first deck's card with the longest face text; it shows face up, whole, in the middle between the status
// strip and the hand strip with how it is used, holds, then folds down to the card in play's tab at the map's bottom left
// and goes, and the move plays on. Its face fits whole with no scroll. A tap opens it whole. At Instant nothing shows.
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { decisionButtons } from "./answer.ts";
import { box, expectFits, expectNoPageScroll, shoot } from "./measure.ts";
import type { MovesPage } from "./moves/moves.tsx";

async function openMoves(page: Page, speed: string | null): Promise<void> {
  if (speed !== null) await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/moves/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

type Rect = { x: number; y: number; w: number };

/** Starts noting the shown card's middle and width on every frame the browser draws, then SAE plays its card. */
const playCard = (page: Page, as: "event" | "points"): Promise<{ id: string; name: string }> =>
  page.evaluate((use) => {
    const rects: Rect[] = [];
    const tick = (): void => {
      const el = document.querySelector('[data-testid="card-shown"]');
      if (el !== null) {
        const r = el.getBoundingClientRect();
        rects.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width });
      }
      requestAnimationFrame(tick);
    };
    tick();
    Object.assign(window, { rects });
    const moves = (window as unknown as { movesPage: MovesPage }).movesPage;
    moves.playCard(use);
    return moves.longest;
  }, as);

const rects = (page: Page): Promise<Rect[]> => page.evaluate(() => (window as unknown as { rects: Rect[] }).rects);
const card = (page: Page) => page.getByTestId("card-shown");

async function picture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await shoot(page, testInfo, "891", name);
  const dir = process.env["SHOTS_DIR"];
  if (dir !== undefined) await page.screenshot({ path: `${dir}/891-${name}-${page.viewportSize()!.width}.png` });
}

test("the rival's card shows whole in the middle with how it is used, then folds to the tab's corner and the move goes on", async ({
  page,
}, testInfo) => {
  await openMoves(page, "slow");
  const longest = await playCard(page, "points");
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId("card-shown-use")).toHaveText("SAE played it for 3 points");
  await expect(card(page).locator(".hand-card-name")).toHaveText(longest.name);
  await expect(page.getByTestId("beat-line")).toHaveText(`SAE played ${longest.name} for its points.`);
  // Held: whole on the screen, nothing in it scrolls, between the status strip and the hand strip, in the middle.
  await expect(async () => {
    const viewport = page.viewportSize()!;
    await expectFits(page, card(page));
    const shown = await box(card(page));
    expect(shown.top).toBeGreaterThanOrEqual((await box(page.getByTestId("status-bar"))).bottom - 1);
    expect(shown.bottom).toBeLessThanOrEqual((await box(page.getByTestId("hand"))).top + 1);
    expect(Math.abs((shown.left + shown.right) / 2 - viewport.width / 2)).toBeLessThan(viewport.width * 0.1);
    // At full size: the animation is in its hold.
    expect(Math.round(shown.width)).toBe(
      await card(page).evaluate((el) => Math.round((el as HTMLElement).offsetWidth)),
    );
  }).toPass({ timeout: 3000 });
  await expectNoPageScroll(page);
  await picture(page, testInfo, "held");

  // At the end of its animation it has folded down, small, to the map's bottom left above the hand strip. Read with the
  // animation paused there, so a busy machine's missed frames cannot hide it.
  const held = await box(card(page));
  const folded = await card(page).evaluate((el) => {
    const animation = el.getAnimations()[0]!;
    animation.pause();
    animation.currentTime = Number(animation.effect!.getTiming().duration) * 0.999;
    return el.getBoundingClientRect().toJSON() as DOMRect;
  });
  const bottom = await box(page.locator(".game-bottom"));
  const middle = { x: folded.left + folded.width / 2, y: folded.top + folded.height / 2 };
  expect(folded.width).toBeLessThan(held.width * 0.3);
  expect(middle.x).toBeLessThan(page.viewportSize()!.width * 0.25);
  expect(middle.y).toBeGreaterThan(bottom.top - 80);
  expect(middle.y).toBeLessThanOrEqual(bottom.top + 1);
  await picture(page, testInfo, "folded");

  // It goes when its beat ends, and the move plays on to LIO's decision.
  await expect(card(page)).toHaveCount(0, { timeout: 8000 });
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
});

test("a card played for its event says so", async ({ page }) => {
  await openMoves(page, "normal");
  await playCard(page, "event");
  await expect(page.getByTestId("card-shown-use")).toHaveText("SAE played it for its event");
  await expect(card(page)).toHaveCount(0, { timeout: 6000 });
});

test("a tap on the shown card opens it whole and ends the move", async ({ page }, testInfo) => {
  await openMoves(page, "slow");
  const longest = await playCard(page, "event");
  await expect(card(page)).toBeVisible();
  await page.getByTestId("card-shown-open").click();
  await expect(card(page)).toHaveCount(0);
  const open = page.locator(".game-lifted:not([hidden])");
  await expect(open.locator(".hand-card-name")).toHaveText(longest.name);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  await picture(page, testInfo, "opened");
});

test("at Instant the card never shows and the move ends at once", async ({ page }) => {
  await openMoves(page, null);
  await playCard(page, "points");
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  expect(await rects(page)).toEqual([]);
});
