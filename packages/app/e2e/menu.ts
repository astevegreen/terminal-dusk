// The status strip's menu (#770), shared by the Playwright smoke tests (not a test file: only *.e2e.ts files are
// tests). Details and a game page's own items (Back, New game, a replay's Close and seed check, Test mode's viewer
// switcher) wait in it.
import type { Locator, Page } from "@playwright/test";

export const menuButton = (page: Page): Locator => page.getByRole("button", { name: "Menu", exact: true });
/** The block the menu opens. */
export const menuBody = (page: Page): Locator => page.locator(".game-menu-body");

/** Opens the menu, when it is shut. */
export async function openMenu(page: Page): Promise<void> {
  if ((await menuButton(page).getAttribute("aria-expanded")) !== "true") await menuButton(page).click();
  await menuBody(page).waitFor();
}

/** Opens the menu and taps its button named `name`. */
export async function menuClick(page: Page, name: string): Promise<void> {
  await openMenu(page);
  await menuBody(page).getByRole("button", { name, exact: true }).click();
}

/** Opens Details, from the menu. */
export const openDetails = (page: Page): Promise<void> => menuClick(page, "Details");

/** The menu's Details button, found while the menu is shut too (its aria-expanded says whether Details shows). */
export const detailsItem = (page: Page): Locator => page.locator(".game-details-button");

/** The hand strip's Log button. */
export const logButton = (page: Page): Locator => page.getByRole("button", { name: "Log", exact: true });

/** Switches Test mode to `viewer` ("LIO", "SAE" or "Spectator") and shuts the menu again, so it covers nothing. */
export async function viewAs(page: Page, viewer: string): Promise<void> {
  await menuClick(page, viewer);
  if ((await menuButton(page).getAttribute("aria-expanded")) === "true") await menuButton(page).click();
  await menuBody(page).waitFor({ state: "hidden" });
}

/**
 * Taps the top strip where nothing is: its right-hand edge. The strip's pieces are buttons that say what they mean (tap
 * to explain), so a test of "a tap elsewhere" needs a spot with no button, which this checks first.
 */
export async function tapNothing(page: Page): Promise<void> {
  const top = (await page.locator(".game-top").boundingBox())!;
  const spot = { x: top.x + top.width - 3, y: top.y + 3 };
  const empty = await page.evaluate(({ x, y }) => {
    const hit = document.elementFromPoint(x, y);
    return hit !== null && hit.closest(".game-top") !== null && hit.closest("button, a, [role=button]") === null;
  }, spot);
  if (!empty) throw new Error("The top strip's right-hand edge is covered, or has a control on it.");
  await page.mouse.click(spot.x, spot.y);
}
