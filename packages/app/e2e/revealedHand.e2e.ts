// A revealed hand (#886; docs/design/screen-layout.md, 3 Dec 2026, item 2), at 844x390 and 1280x800, on the real game
// view (e2e/moves/): a card shows LIO SAE's hand, and a panel opens in the middle with SAE's cards face up in a row; each
// opens whole when tapped; it stays until closed, then the move goes on; the eye on the rival's hand count then lists the
// cards seen and when. A card that shows SAE LIO's hand gives only the notice and a glow on the hand strip. The panel
// opens at Instant and with reduced motion too: it is the one thing a move waits for at every speed.
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { decisionButtons } from "./answer.ts";
import { box, shoot } from "./measure.ts";
import type { MovesPage } from "./moves/moves.tsx";

async function openMoves(page: Page, speed: string | null): Promise<void> {
  if (speed !== null) await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/moves/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const revealed = (page: Page): Promise<MovesPage["revealed"]> =>
  page.evaluate(() => (window as unknown as { movesPage: MovesPage }).movesPage.revealed);
const call = (page: Page, what: "showHand" | "handSeen"): Promise<void> =>
  page.evaluate((name) => (window as unknown as { movesPage: MovesPage }).movesPage[name](), what);

/** A screenshot in the test's output folder, and in the folder SHOTS_DIR names when it is set. */
async function picture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await shoot(page, testInfo, "886", name);
  const dir = process.env["SHOTS_DIR"];
  if (dir !== undefined) await page.screenshot({ path: `${dir}/886-${name}-${page.viewportSize()!.width}.png` });
}

const panel = (page: Page) => page.getByTestId("reveal-panel");
const eye = (page: Page) => page.getByTestId("seen-eye");

test("a revealed hand opens a panel in the middle, each card opens whole, it stays until closed, and the eye reopens the cards", async ({
  page,
}, testInfo) => {
  await openMoves(page, "normal");
  const cards = await revealed(page);
  await expect(eye(page)).toHaveCount(0);
  await call(page, "showHand");

  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator(".reveal-card")).toHaveCount(cards.length);
  for (const { name } of cards)
    await expect(panel(page).getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
  // In the middle of the screen, whole, and clear of the hand strip.
  const viewport = page.viewportSize()!;
  await expect(async () => {
    const shown = await box(panel(page));
    const strip = await box(page.getByTestId("hand"));
    expect(shown.left).toBeGreaterThanOrEqual(0);
    expect(shown.right).toBeLessThanOrEqual(viewport.width);
    expect(shown.top).toBeGreaterThanOrEqual(0);
    expect(shown.bottom).toBeLessThanOrEqual(strip.top + 1);
    expect(Math.abs((shown.left + shown.right) / 2 - viewport.width / 2)).toBeLessThan(viewport.width * 0.2);
  }).toPass();
  await picture(page, testInfo, "panel");
  // The move waits for it: the decision does not show in the time of several beats (0.7 s each at Normal).
  const yes = decisionButtons(page).getByText("Yes", { exact: true });
  await expect(expect(yes).toBeVisible({ timeout: 2500 })).rejects.toThrow();
  await expect(panel(page)).toBeVisible();
  await expect(decisionButtons(page)).toHaveCount(0);

  // A card opens whole, and closes back to the row.
  await panel(page).locator(".reveal-card").first().click();
  await expect(panel(page).locator(".card-face")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page).locator(".reveal-card")).toHaveCount(cards.length);
  await expect(panel(page)).toBeVisible();

  await page.getByTestId("reveal-close").click();
  await expect(panel(page)).toHaveCount(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();

  // The eye on the rival's hand count lists them, with when.
  await expect(eye(page)).toBeVisible();
  const target = await box(eye(page));
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(target.height).toBeGreaterThanOrEqual(44);
  await eye(page).click();
  const sheet = page.locator('[data-pile="rivalHand"]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Cards you saw in SAE's hand");
  await expect(sheet).toContainText(/Era 1, turn \d+/);
  for (const { name } of cards) await expect(sheet.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
  await picture(page, testInfo, "eye");
  // Escape closes the sheet and gives the keyboard back to the eye; Enter opens it again.
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(eye(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
});

test("a hand shown to SAE gives only the notice and a glow on the hand strip, and no panel", async ({ page }) => {
  await openMoves(page, "slow");
  await call(page, "handSeen");
  await expect(page.getByTestId("beat-line")).toHaveText("SAE has seen your hand.");
  await expect(page.getByTestId("hand")).toHaveAttribute("data-seen", "true");
  await expect(panel(page)).toHaveCount(0);
  await expect(eye(page)).toHaveCount(0);
  await page.getByTestId("move-skip").click();
  await expect(page.getByTestId("hand")).not.toHaveAttribute("data-seen", "true");
});

test("the panel opens at Instant and with reduced motion too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMoves(page, null);
  await call(page, "showHand");
  await expect(panel(page)).toBeVisible();
  await page.getByTestId("reveal-close").click();
  await expect(panel(page)).toHaveCount(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  await expect(eye(page)).toBeVisible();
});
