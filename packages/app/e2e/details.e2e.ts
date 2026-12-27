// The Details panel (L10, #490; docs/design/screen-layout.md), at 844x390, 1280x800 and 1920x1080 (sizes.ts). The
// sheet is gone: what its Details tab showed (the rival's hand size, the cards in play, the discard pile and the
// three Contingency decks) is two taps away, the strip's menu and then Details (#770), with no page scroll and
// nothing to scroll inside the panel. One thing is open at a time: the panel, the log drawer and a lifted card each close
// when another opens. A screenshot of the open panel at each size is saved in the test's output folder.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { liftedCard, stripChips } from "./answer.ts";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { detailsItem, logButton, menuBody, menuButton, openDetails, openMenu, tapNothing } from "./menu.ts";
import { isLarge, sizesFor } from "./sizes.ts";
import { NO_MAP_PAGE, startSixRegionGame } from "./start.ts";

const OLD_DETAILS_TAB = ["opponent", "this-game", "contingency"];
const panelOf = (page: Page): Locator => page.getByRole("dialog", { name: "Game details", includeHidden: true });
const drawerOf = (page: Page): Locator => page.getByRole("dialog", { name: "Game log", includeHidden: true });

/**
 * Each part of the Details panel (#780) can be scrolled to, and then shows in full inside the screen and inside the
 * panel's own box. The panel scrolls (its body is a keyboard-reachable group) now that it holds five sections.
 */
async function expectAllShown(page: Page): Promise<void> {
  const panel = panelOf(page);
  const body = panel.locator(".game-details-body");
  await expect(body).toHaveAttribute("tabindex", "0");
  const inside = await box(body);
  for (const id of [...OLD_DETAILS_TAB, "records", "map-key"]) {
    const part = page.getByTestId(id);
    await part.scrollIntoViewIfNeeded();
    await expect(part, id).toBeInViewport({ ratio: 1 });
    const b = await box(part);
    expect(b.top, id).toBeGreaterThanOrEqual(inside.top - 0.5);
    expect(b.bottom, id).toBeLessThanOrEqual(inside.bottom + 0.5);
  }
  // Every box says what it is about (27 Dec 2026 playtest, pictures S18): a heading, or the scoring box's own first line.
  const first = await body
    .locator(":scope > section")
    .evaluateAll((all) => all.map((el) => (el as HTMLElement).innerText.split("\n")[0]));
  const titled = await body
    .locator(":scope > section")
    .evaluateAll((all) =>
      all.map((el) => (el.getAttribute("aria-label") === "Scoring now" ? "If the era scored now:" : el.ariaLabel)),
    );
  expect(titled.length).toBeGreaterThan(3);
  expect(first).toEqual(titled);
  // The rival's hand is a number only, as it was in the tab; the discard pile is the strip's button now.
  await expect(page.getByTestId("opponent")).toHaveText(/^SAE holds \d+ cards$/);
  await expect(page.getByTestId("this-game")).toContainText("In play:");
  await expect(page.getByTestId("this-game")).toContainText("Deck:");
  await expect(page.getByTestId("this-game")).not.toContainText("Discard pile:");
  for (const deck of ["LIO:", "SAE:", "World:"]) await expect(page.getByTestId("contingency")).toContainText(deck);
  // Each side's special ability (#602), in full and inside the panel too.
  const abilities = page.getByTestId("abilities");
  await abilities.scrollIntoViewIfNeeded();
  await expect(abilities).toBeInViewport({ ratio: 1 });
  const a = await box(abilities);
  expect(a.top, "abilities").toBeGreaterThanOrEqual(inside.top - 0.5);
  expect(a.bottom, "abilities").toBeLessThanOrEqual(inside.bottom + 0.5);
  await expect(abilities).toContainText("Resilient institutions");
  await expect(abilities).toContainText("Unified command");
}

test("Details, from the menu, shows everything the old Details tab showed, at every size, with no page scroll", async ({
  page,
}, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page);
    await expect(page.getByRole("tab")).toHaveCount(0);
    const panel = panelOf(page);
    await expect(panel).toBeHidden();
    const menu = await box(menuButton(page));
    expect(menu.height).toBeGreaterThanOrEqual(44);
    expect(menu.width).toBeGreaterThanOrEqual(44);
    expect(menu.bottom).toBeLessThanOrEqual((await box(page.locator(".game-top"))).bottom + 0.5);

    // The menu, then Details: the menu shuts and the panel opens.
    await openMenu(page);
    const button = await box(detailsItem(page));
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.width).toBeGreaterThanOrEqual(44);
    await detailsItem(page).click();
    await expect(panel).toBeVisible();
    await expect(menuBody(page)).toBeHidden();
    await expect(detailsItem(page)).toHaveAttribute("aria-expanded", "true");
    await expect.poll(async () => Math.round((await box(panel)).right)).toBe(size.width);
    await expectAllShown(page);
    await expectNoPageScroll(page);
    // About half the width at most, on the right, between the thin banner and the hand strip; the prompt stays in
    // sight.
    const p = await box(panel);
    expect(p.left).toBeGreaterThanOrEqual(size.width * 0.4);
    expect(p.top).toBeGreaterThanOrEqual((await box(page.getByTestId("prompt"))).bottom - 1);
    expect(p.bottom).toBeLessThanOrEqual((await box(page.getByTestId("hand"))).top + 0.5);
    await expect(page.getByTestId("prompt")).toBeInViewport({ ratio: 1 });
    await expectTapTargets(page);
    await shoot(page, testInfo, "l10", "details");
  }
});

test("in a game with no map, the Details panel still shows everything in full", async ({ page }) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await page.goto(NO_MAP_PAGE);
    await page.getByRole("button", { name: "Play against the AI" }).click();
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await expect(page.getByTestId("map-area")).toContainText("No map in this game");
    await openDetails(page);
    await expectAllShown(page);
    await expectNoPageScroll(page);
    // The prompt stays in sight above the panel, and the hand strip below it.
    const panel = await box(panelOf(page));
    expect(panel.top).toBeGreaterThanOrEqual((await box(page.getByTestId("prompt"))).bottom - 1);
    expect(panel.bottom).toBeLessThanOrEqual((await box(page.getByTestId("hand"))).top + 0.5);
  }
});

// #674: a phone's strip shows only a short word for the era (#770), so the Details panel names it too, in full, in
// the words the status strip gives a screen reader. A wide screen's strip shows the longer words.
test("on a phone, Details names the era in the status bar's words, inside the screen", async ({ page }, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page);
    const inBar = page.getByTestId("status-bar").getByText("The Thaw (Era 1, 1991–2001)", { exact: true });
    await expect(inBar).toHaveCount(1);
    if (isLarge(size)) await expect(page.locator(".strip-era .strip-long")).toBeInViewport({ ratio: 1 });
    else await expect(page.locator(".strip-era .strip-short")).toBeInViewport({ ratio: 1 });

    await openDetails(page);
    const line = page.getByTestId("era").getByText((await inBar.textContent())!, { exact: true });
    await expect(line).toBeInViewport({ ratio: 1 });
    // In full: not cut short, and inside the panel's own box, which is no taller for it (expectAllShown).
    const [scrollWidth, clientWidth] = await line.evaluate((el) => [el.scrollWidth, el.clientWidth] as const);
    expect(scrollWidth, "the era is not cut short").toBeLessThanOrEqual(clientWidth);
    const panel = await box(panelOf(page));
    const shown = await box(line);
    expect(shown.top).toBeGreaterThanOrEqual(panel.top - 0.5);
    expect(shown.bottom).toBeLessThanOrEqual(panel.bottom + 0.5);
    expect(shown.right).toBeLessThanOrEqual(panel.right + 0.5);
    await expectAllShown(page);
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    await shoot(page, testInfo, "674", "details-era");
  }
});

test("one thing open at a time: the Details panel, the log drawer and a lifted card each close when another opens", async ({
  page,
}) => {
  await startSixRegionGame(page);
  const panel = panelOf(page);
  const drawer = drawerOf(page);

  await openDetails(page);
  await expect(panel).toBeVisible();
  // The Log button opens the log in its place.
  await logButton(page).click();
  await expect(drawer).toBeVisible();
  await expect(panel).toBeHidden();
  // Details opens the panel in the log's place.
  await openDetails(page);
  await expect(panel).toBeVisible();
  await expect(drawer).toBeHidden();
  // A card lifted from the strip closes the panel...
  await stripChips(page).first().click();
  await expect(liftedCard(page)).toHaveCount(1);
  await expect(panel).toBeHidden();
  // ...and opening the panel drops the card.
  await openDetails(page);
  await expect(panel).toBeVisible();
  await expect(liftedCard(page)).toHaveCount(0);
  // The Menu button opens the menu in its place, and a tap outside the panel closes it.
  await menuButton(page).click();
  await expect(menuBody(page)).toBeVisible();
  await expect(panel).toBeHidden();
  await openDetails(page);
  await tapNothing(page);
  await expect(panel).toBeHidden();
});
