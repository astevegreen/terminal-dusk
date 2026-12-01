// A replay's bottom edge and its Details drawer (#780), at both configured sizes (844x390 and 1280x800): the step
// controls, the Hands, Discard, Removed, Log and Mute buttons all fit the screen with no scroll, each at least 44 px,
// in keyboard order and with a name a screen reader can say; Play steps on and Pause stops; and the Details drawer
// opens and closes with the focus back on its opener. Screenshots are attached.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { playToGameOver } from "./finishGame.ts";
import { box, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { menuButton, menuClick, openDetails } from "./menu.ts";
import { fixRandom } from "./start.ts";

async function watchReplay(page: Page): Promise<void> {
  await fixRandom(page, 1);
  await playToGameOver(page);
  await menuClick(page, "Watch replay");
  await expect(page.locator(".replay-move")).toHaveText(/^Move 1 of \d+$/);
}

test("replay: the strip's controls fit with no scroll, each at least 44 px, in keyboard order", async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await watchReplay(page);
  const bottom = page.locator(".game-bottom");
  const viewport = page.viewportSize()!;
  const names = ["First", "Back", "Play", "Forward", "Last"];
  for (const name of names)
    await expect(bottom.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  for (const name of [/^Both hands, \d+ cards$/, /^Discard pile, \d+ cards?$/, /^Removed from the game, \d+ cards?$/]) {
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

test("replay: Play steps on and Pause stops it", async ({ page }) => {
  test.setTimeout(180_000);
  // A fake clock that still runs, so Play's interval is moved on by hand instead of waited for.
  await page.clock.install();
  await watchReplay(page);
  const step = page.locator(".replay-move");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.runFor(1600);
  await expect(step).toHaveText(/^Move [2-9]\d* of \d+$/);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const paused = await step.innerText();
  await page.clock.runFor(6000);
  await expect(step).toHaveText(paused);
});

test("replay: the Details drawer opens and closes with the focus back on its opener", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await watchReplay(page);
  await openDetails(page);
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details).toBeVisible();
  const sections = await details
    .locator(".game-details-body > section")
    .evaluateAll((all) => all.map((s) => s.getAttribute("data-testid")));
  expect(sections.slice(0, 2)).toEqual(["this-game", "records"]);
  expect(sections.at(-1)).toBe("map-key");
  await expectTapTargets(page);
  await shoot(page, testInfo, "replay-details", "open");
  await details.getByRole("button", { name: "Close", exact: true }).click();
  await expect(details).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
});
