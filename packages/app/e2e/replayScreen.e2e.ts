// The replay on the map-first screen: the drawn map fills the screen, a step lights the countries it touched, both hands
// are in the Hands sheet, Close and the seed check are in the menu and the Details panel (#493). Also a replay's bottom edge and its Details drawer (#780), at both configured sizes (844x390 and 1280x800): the step
// controls, the Hands, Discard, Removed, Log and Mute buttons all fit the screen with no scroll, each at least 44 px,
// in keyboard order and with a name a screen reader can say; Play steps on and Pause stops; and the Details drawer
// opens and closes with the focus back on its opener. Screenshots are attached. One finished game serves all three
// checks, and the replay map's (each used to play its own, about 30 s a game, #1043); Play goes last because it moves the replay on.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { playToGameOver } from "./finishGame.ts";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { menuBody, menuButton, menuClick, openDetails, openMenu } from "./menu.ts";
import { fixRandom } from "./start.ts";

/** Every country marker's text (its name and influence), so two steps' maps can be compared. */
const markers = (page: Page): Promise<string[]> =>
  page
    .getByTestId("map-area")
    .locator(".dm-marker")
    .evaluateAll((all) => all.map((el) => el.textContent ?? ""));

async function watchReplay(page: Page): Promise<void> {
  await fixRandom(page, 1);
  await playToGameOver(page);
  await menuClick(page, "Watch replay");
  await expect(page.locator(".replay-move")).toHaveText(/^Move 1 of \d+$/);
}

test("replay: the map, the strip, the Details drawer and Play, on one finished game", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await watchReplay(page);
  await test.step("the strip's controls fit with no scroll, each at least 44 px, in keyboard order", async () => {
    const bottom = page.locator(".game-bottom");
    const viewport = page.viewportSize()!;
    const names = ["First", "Back", "Play", "Forward", "Last"];
    for (const name of names)
      await expect(bottom.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    for (const name of [
      /^Both hands, \d+ cards$/,
      /^Discard pile, \d+ cards?$/,
      /^Removed from the game, \d+ cards?$/,
    ]) {
      await expect(bottom.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(bottom.getByRole("button", { name: "Log", exact: true })).toBeInViewport({ ratio: 1 });
    await expect(bottom.locator(".game-mute-button")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".replay-move")).toBeInViewport({ ratio: 1 });
    // Nothing in the bottom edge scrolls, and the page does not either.
    const scrolls = await bottom.evaluate((el) =>
      [el, ...el.querySelectorAll("*")].some((child) => child.scrollWidth > child.clientWidth + 1),
    );
    expect(scrolls).toBe(false);
    expect((await box(bottom)).right).toBeLessThanOrEqual(viewport.width);
    await expectNoPageScroll(page);
    await expectTapTargets(page);

    // The keyboard goes Play, Forward, Last (First and Back are off on the first step), then the strip's own buttons, then Log and Mute.
    await bottom.getByRole("button", { name: "Play", exact: true }).focus();
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      seen.push(
        await page.evaluate(
          () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "",
        ),
      );
      await page.keyboard.press("Tab");
    }
    // First and Back are disabled on the first step, so the walk meets Play first.
    expect(seen.findIndex((n) => n === "Play")).toBeLessThan(seen.findIndex((n) => n === "Forward"));
    expect(seen.findIndex((n) => n === "Last")).toBeLessThan(seen.findIndex((n) => /^Both hands/.test(n)));
    expect(seen.findIndex((n) => /^Both hands/.test(n))).toBeLessThan(seen.findIndex((n) => n === "Log"));
    await shoot(page, testInfo, "replay-strip", "first-step");
  });
  await test.step("the Details drawer opens and closes with the focus back on its opener", async () => {
    await openDetails(page);
    const details = page.getByRole("dialog", { name: "Game details" });
    await expect(details).toBeVisible();
    const sections = await details
      .locator(".game-details-body > section")
      .evaluateAll((all) => all.map((s) => s.getAttribute("data-testid")));
    expect(sections.slice(0, 2)).toEqual(["this-game", "scoring-now", "records"]);
    expect(sections.at(-1)).toBe("map-key");
    await expectTapTargets(page);
    await shoot(page, testInfo, "replay-details", "open");
    await details.getByRole("button", { name: "Close", exact: true }).click();
    await expect(details).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });
  await test.step("the map fills the screen, the controls sit at the bottom edge, and a step lights what it touched", async () => {
    const step = page.locator(".replay-move");
    const total = Number(/of (\d+)$/.exec(await step.innerText())![1]);
    const viewport = page.viewportSize()!;

    // The map is the whole screen, edge to edge, and the page never scrolls.
    const map = page.getByTestId("map-area");
    await expect(map.locator(".dm-marker").first()).toBeVisible();
    const mapBox = await box(map);
    expect(mapBox.left).toBeCloseTo(0, 0);
    expect(mapBox.top).toBeCloseTo(0, 0);
    expect(mapBox.width).toBeCloseTo(viewport.width, 0);
    expect(mapBox.height).toBeCloseTo(viewport.height, 0);
    await expectNoPageScroll(page);

    // The controls are one landmark, at the bottom edge beside the strip's counts, which takes at most 15% of the
    // height; the status strip at most 12%.
    const topBar = page.locator(".game-top");
    await expect(page.getByRole("navigation", { name: "Replay controls" })).toHaveCount(1);
    await expect(page.locator(".game-bottom").getByRole("navigation", { name: "Replay controls" })).toBeVisible();
    // All five are on the screen in full, none scrolled out of the bottom edge.
    for (const name of ["First", "Back", "Forward", "Last"])
      await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    await expect(step).toBeInViewport({ ratio: 1 });
    await expect(topBar.getByTestId("status-bar")).toBeVisible();
    expect((await box(topBar)).height).toBeLessThanOrEqual(viewport.height * 0.12);
    const bottom = await box(page.locator(".game-bottom"));
    expect(viewport.height - bottom.top).toBeLessThanOrEqual(viewport.height * 0.15);
    await expectTapTargets(page);
    await shoot(page, testInfo, "replay", "first-step");

    // Forward to the first step that touched a country: it lights up, and the map's influence differs from the step
    // before.
    const touched = map.locator('.dm-marker[data-touched="true"]');
    let before = await markers(page);
    for (let k = 1; k < total && (await touched.count()) === 0; k++) {
      before = await markers(page);
      await page.getByRole("button", { name: "Forward", exact: true }).click();
      await expect(step).toHaveText(`Move ${k + 1} of ${total}`);
    }
    await expect(touched.first()).toBeVisible();
    expect(await markers(page)).not.toEqual(before);
    await shoot(page, testInfo, "replay", "touched");

    // Both hands are in the Hands button's sheet (#780).
    await page.getByRole("button", { name: /^Both hands, \d+ cards$/ }).click();
    const hands = page.getByRole("dialog", { name: "Both hands" });
    await expect(hands.getByText(/^LIO hand \(\d+\)$/)).toBeVisible();
    await expect(hands.getByText(/^SAE hand \(\d+\)$/)).toBeVisible();
    await expectTapTargets(page);
    await hands.getByRole("button", { name: "Close", exact: true }).click();
    await openDetails(page);
    const details = page.getByRole("dialog", { name: "Game details" });
    await expectTapTargets(page);
    await expectNoPageScroll(page);
    await shoot(page, testInfo, "replay", "details-open");
    await details.getByRole("button", { name: "Close", exact: true }).click();

    // The last step: the page still unscrolled, with Close in the menu.
    await page.getByRole("button", { name: "Last", exact: true }).click();
    await openMenu(page);
    await expect(menuBody(page).getByRole("button", { name: "Close", exact: true })).toBeVisible();
    await expectNoPageScroll(page);
    expect((await box(topBar)).height).toBeLessThanOrEqual(viewport.height * 0.12);
    await shoot(page, testInfo, "replay", "last-step");

    // The Details panel holds the seed check; the result is in the status strip.
    await openDetails(page);
    await expect(details.getByText(/^Seed checked: \S+$/)).toBeVisible();
    await expectNoPageScroll(page);
  });
  await test.step("Play steps on and Pause stops it", async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "First", exact: true }).click();
    // A fake clock that still runs, so Play's interval is moved on by hand instead of waited for.
    await page.clock.install();
    const step = page.locator(".replay-move");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.clock.runFor(1600);
    await expect(step).toHaveText(/^Move [2-9]\d* of \d+$/);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const paused = await step.innerText();
    await page.clock.runFor(6000);
    await expect(step).toHaveText(paused);
  });
});
