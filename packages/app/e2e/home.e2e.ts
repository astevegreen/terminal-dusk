// The home menu (#769; docs/design/screen-layout.md, Home menu), at both configured sizes (844x390 first): the map's
// picture fills the screen with one slim panel over it, nothing scrolls, every control is a tap target, each entry
// opens its screen, and the keyboard reaches everything in order. Screenshots are saved in the test's output folder.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { CHECK_FAILED, RETRY } from "../src/entitlements/EntitlementNotice.tsx";
import { stripChips } from "./answer.ts";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import { OWNER_PAGE } from "./start.ts";

// The home page's player is free, so the Full Game's two entries carry its tag (#913, fullGameButtons.e2e.ts).
const AI_ENTRIES = [
  "Play against the AI Full Game",
  "Play 1991 to 2027 Full Game",
  "Play the free game: The Thaw (Era 1)",
];
const ENTRIES = [...AI_ENTRIES, "Tutorial", "Continue game", "Play online", "Replays", "Codex", "Settings"];
const TIERS = ["Easy", "Medium", "Hard"];

const panel = (page: Page): Locator => page.locator(".home-panel");
const entry = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true });
const radio = (page: Page, name: string): Locator => page.getByRole("radio", { name, exact: true });

/** The panel is at most a third of the screen, wholly on it, and neither it nor the page scrolls. */
async function expectSlimPanel(page: Page): Promise<void> {
  const viewport = page.viewportSize()!;
  const at = await box(panel(page));
  expect(at.width).toBeLessThanOrEqual(viewport.width / 3);
  expect(at.left).toBeGreaterThanOrEqual(0);
  expect(at.right).toBeLessThanOrEqual(viewport.width / 2);
  expect(at.top).toBeGreaterThanOrEqual(0);
  expect(at.bottom).toBeLessThanOrEqual(viewport.height);
  const scrolls = await panel(page).evaluate((el) => [
    el.scrollHeight - el.clientHeight,
    el.scrollWidth - el.clientWidth,
  ]);
  expect(scrolls, "how far the panel scrolls, down and across").toEqual([0, 0]);
  await expectNoPageScroll(page);
}

/** Every button and difficulty is at least 44 px both ways, on screen, with its words inside it. */
async function expectControls(page: Page, buttons: number): Promise<void> {
  const controls = panel(page).locator("button, .difficulty label");
  await expect(controls).toHaveCount(buttons + TIERS.length);
  for (const control of await controls.all()) {
    const name = (await control.textContent()) ?? "a control";
    await expect(control, name).toBeInViewport({ ratio: 1 });
    const size = await box(control);
    expect(size.height, `${name} height`).toBeGreaterThanOrEqual(44);
    expect(size.width, `${name} width`).toBeGreaterThanOrEqual(44);
    const spill = await control.evaluate((el) =>
      el instanceof HTMLInputElement ? 0 : el.scrollWidth - el.clientWidth,
    );
    expect(spill, `${name} words spilling out`).toBeLessThanOrEqual(0);
  }
}

test("the map's picture fills the screen behind the panel, with no markers or names", async ({ page }) => {
  await page.goto("/");
  const picture = page.locator(".home-map .dm-picture");
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const viewport = page.viewportSize()!;
  const at = await box(picture);
  // To within a pixel: the browser places the centred picture on fractions of one.
  expect(at.left).toBeLessThan(1);
  expect(at.top).toBeLessThan(1);
  expect(at.right).toBeGreaterThan(viewport.width - 1);
  expect(at.bottom).toBeGreaterThan(viewport.height - 1);
  await expect(page.locator(".home-map .dm-tint")).toHaveCount(6);
  await expect(page.locator(".dm-marker, .dm-region, .dm-home, .region-chip")).toHaveCount(0);
  await expect(page.getByText("Blue Marble imagery: NASA Earth Observatory")).toBeInViewport({ ratio: 1 });
});

test("one slim panel holds every entry, the difficulty and the sound, with nothing scrolling", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Terminal Dusk" })).toBeInViewport({ ratio: 1 });
  await expect(panel(page)).toHaveCount(1);
  await expectSlimPanel(page);
  // Eight entries and Mute; Test mode is off the panel.
  await expectControls(page, ENTRIES.length + 1);
  // The three difficulties are one row.
  const rows = await Promise.all(TIERS.map(async (tier) => (await box(radio(page, tier))).top));
  expect(new Set(rows).size).toBe(1);
  // A large screen gets the same panel, larger: wider than a phone's third.
  if (page.viewportSize()!.width >= 1280) expect((await box(panel(page))).width).toBeGreaterThan(844 / 3);
  await shoot(page, testInfo, "769", "home");
});

test("the panel still fits when it says the check of what the player owns failed (#686)", async ({
  page,
}, testInfo) => {
  await page.goto(`${OWNER_PAGE}?checkFails`);
  await expect(page.getByRole("alert")).toContainText(CHECK_FAILED);
  await expect(entry(page, RETRY)).toBeVisible();
  await expectSlimPanel(page);
  await expectControls(page, ENTRIES.length + 2);
  await shoot(page, testInfo, "769", "home-check-failed");
});

test("a new player meets Medium (#508)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("group", { name: "AI difficulty" })).toBeVisible();
  await expect(radio(page, "Medium")).toBeChecked();
  await expect(radio(page, "Easy")).not.toBeChecked();
  await expect(radio(page, "Hard")).not.toBeChecked();
});

// The free player's two Full Game entries open the offer instead (fullGameButtons.e2e.ts, #1103).
for (const name of AI_ENTRIES.slice(2)) {
  test(`"${name}" opens the side picker, whose Back returns to the panel`, async ({ page }, testInfo) => {
    await page.goto("/");
    await entry(page, name).click();
    await expect(page.getByRole("heading", { name: "Play against the AI" })).toBeVisible();
    await expect(entry(page, "Play as LIO")).toBeVisible();
    await expect(entry(page, "Play as SAE")).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(0);
    const back = await box(entry(page, "Back"));
    expect(back.height).toBeGreaterThanOrEqual(44);
    expect(back.width).toBeGreaterThanOrEqual(44);
    await shoot(page, testInfo, "769", "side-picker");
    // The nudge to the tutorial (tutorialNudge.tsx) fits here and on a phone held upright.
    const nudge = entry(page, "Play the tutorial first");
    for (const size of [page.viewportSize()!, { width: 375, height: 667 }]) {
      await page.setViewportSize(size);
      await expect(nudge).toBeInViewport({ ratio: 1 });
      const at = await box(nudge);
      expect(at.height).toBeGreaterThanOrEqual(44);
      expect(at.width).toBeGreaterThanOrEqual(44);
    }
    await entry(page, "Back").click();
    await expect(panel(page)).toBeVisible();
  });
}

test('"Tutorial" opens the tutorial', async ({ page }) => {
  await page.goto("/");
  await entry(page, "Tutorial").click();
  await expect(page.locator(".tutorial-coach")).toBeVisible();
});

test('"Play online" opens online play', async ({ page }) => {
  await page.goto("/");
  await entry(page, "Play online").click();
  await expect(page.getByRole("heading", { name: "Play online" })).toBeVisible();
});

test("the dev server's Test mode is a whole tap target in the map's corner, off the panel (#911)", async ({ page }) => {
  await page.goto("/");
  const button = entry(page, "Test mode");
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(panel(page).getByRole("button", { name: "Test mode" })).toHaveCount(0);
  const at = await box(button);
  expect(at.height).toBeGreaterThanOrEqual(44);
  expect(at.width).toBeGreaterThanOrEqual(44);
  const beside = await box(panel(page));
  expect(at.left >= beside.right || at.top >= beside.bottom || at.bottom <= beside.top, "overlaps the panel").toBe(
    true,
  );
});

test('"Test mode" opens test mode', async ({ page }) => {
  await page.goto("/");
  await entry(page, "Test mode").click();
  await expect(page.getByRole("heading", { name: "Test mode" })).toBeVisible();
  // Its opening decision is a card pick, answered from the hand strip.
  await expect(stripChips(page).first()).toBeVisible();
});

test("the keyboard goes through the entries, the difficulty and the sound in order", async ({ page }) => {
  await page.goto("/");
  await expect(panel(page)).toBeVisible();
  for (const name of ENTRIES) {
    await page.keyboard.press("Tab");
    await expect(entry(page, name)).toBeFocused();
  }
  // One Tab stop for the difficulty, on the chosen one; the arrows change it.
  await page.keyboard.press("Tab");
  await expect(radio(page, "Medium")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "Hard")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(entry(page, "Mute")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(entry(page, "Test mode")).toBeFocused();
  // Back to the first entry, which Enter opens.
  await page.goto("/");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  // A free player's first entry belongs to the Full Game, so Enter opens its offer (#1103).
  await expect(page.getByRole("region", { name: "The Full Game" })).toBeVisible();
});

// The picture is its own file of script, not part of the first one (#1149): until it arrives the box is there and
// hidden, so nothing moves when it does; at a phone's density 3 it is the same picture, drawn and covering the screen.
test.describe("at density 3", () => {
  test.use({ deviceScaleFactor: 3 });
  test("the picture arrives into the box it already had, and is drawn", async ({ page }) => {
    // Hold the picture's chunk, so the box is measured before it, then let it through.
    let release = (): void => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/blueMarble\.webp\?|blueMarble-[\w-]+\.js/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    const picture = page.locator(".home-map .dm-picture");
    await expect(picture).toHaveCount(1);
    await expect(picture).not.toHaveAttribute("src", /./);
    const before = await box(picture);
    release();
    await expect(page.locator(".home-map .dm-picture[src]")).toBeVisible();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    const after = await box(picture);
    expect([after.left, after.top, after.width, after.height]).toEqual([
      before.left,
      before.top,
      before.width,
      before.height,
    ]);
    expect(await picture.evaluate((img: HTMLImageElement) => img.src.startsWith("data:image/webp"))).toBe(true);
    const viewport = page.viewportSize()!;
    expect(after.left).toBeLessThan(1);
    expect(after.right).toBeGreaterThan(viewport.width - 1);
  });
});
