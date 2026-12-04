// The score, Escalation and tech race tracks move when their events play (#889, step 5 of #883), at 844x390 and 1280x800,
// on the real game view (e2e/trackMoves/): a frame whose events move a track plays one beat for the event. The score's
// marker slides with "+2 LIO" over its label, Escalation fills step by step with a pulse, a crisis puts a banner in the
// middle that waits for a tap, and a tech race attempt moves (or shakes) its marker with the drawn number. The strip
// keeps its shape while they move; Skip, Instant and reduced motion show the new values at once with nothing moving
// (reduced motion with a steady highlight). Every other suite runs at Instant (playwright.config.ts).
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { decisionButtons } from "./answer.ts";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import type { TrackKind, TrackPage } from "./trackMoves/trackMoves.tsx";

type Speed = "slow" | "normal" | "instant";

async function open(page: Page, speed: Speed): Promise<TrackPage["start"]> {
  await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/trackMoves/index.html");
  await expect(page.getByTestId("tracks")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => (window as unknown as { trackPage: TrackPage }).trackPage.start);
}

const play = (page: Page, kind: TrackKind): Promise<void> =>
  page.evaluate((k) => (window as unknown as { trackPage: TrackPage }).trackPage.play(k), kind);

/** How many animations run on elements matching `selector` right now. */
const running = (page: Page, selector: string): Promise<number> =>
  page.evaluate(
    (s) => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.matches(s)).length,
    selector,
  );

const beatLine = (page: Page): Locator => page.getByTestId("beat-line");
const swing = (page: Page): Locator => page.locator(".track-swing");
const banner = (page: Page): Locator => page.getByTestId("crisis-banner");
const marker = (page: Page): Locator => page.locator(".track-marker");

/** The strip's parts sit left to right with none over another, and the strip keeps its height. */
async function expectStripWhole(page: Page): Promise<void> {
  const strip = page.locator(".game-top");
  let right = 0;
  for (const selector of [
    ".track-score",
    '[data-testid="tech-track"]',
    ".track-escalation",
    '.side-chip[data-side="sae"]',
  ]) {
    const b = await box(strip.locator(selector));
    expect(b.left, selector).toBeGreaterThanOrEqual(right - 0.5);
    right = b.right;
  }
  await expectNoPageScroll(page);
}

test("the score marker slides with +2 LIO over its label, and the strip keeps its shape", async ({
  page,
}, testInfo) => {
  await open(page, "slow");
  const before = await box(page.locator(".track-score"));
  const stripBefore = await box(page.locator(".game-top"));
  await play(page, "score");
  await expect(swing(page)).toHaveText("+2 LIO");
  await expect.poll(() => running(page, ".track-marker")).toBeGreaterThan(0);
  // The swing takes no room: the column and the strip are as wide as before, and the swing lies inside the column.
  const during = await box(page.locator(".track-score"));
  expect(during.width).toBeCloseTo(before.width, 0);
  expect((await box(page.locator(".game-top"))).width).toBeCloseTo(stripBefore.width, 0);
  const s = await box(swing(page));
  expect(s.left).toBeGreaterThanOrEqual(during.left - 0.5);
  expect(s.right).toBeLessThanOrEqual(during.right + 0.5);
  await expectStripWhole(page);
  await shoot(page, testInfo, "889", "score");
  await expect(beatLine(page)).toHaveCount(0);
  await expect(swing(page)).toHaveCount(0);
  await expect.poll(() => running(page, ".track-marker")).toBe(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
});

test("Escalation fills step by step with a pulse, then rests", async ({ page }, testInfo) => {
  const start = await open(page, "slow");
  await play(page, "escalation");
  await expect(page.locator(".esc-segment[data-move='up']")).toHaveCount(2);
  await expect.poll(() => running(page, ".esc-segment")).toBe(2);
  await expect.poll(() => running(page, ".esc-segments")).toBe(1);
  await expectStripWhole(page);
  await shoot(page, testInfo, "889", "escalation");
  await expect(beatLine(page)).toHaveCount(0);
  await expect(page.locator(".esc-segment[data-on='true']")).toHaveCount(start.escalation + 3);
  await expect.poll(() => running(page, ".esc-segment, .esc-segments")).toBe(0);
});

test("an Escalation crisis banner stands in the middle and waits for a tap", async ({ page }, testInfo) => {
  await open(page, "normal");
  await play(page, "crisis");
  await expect(banner(page)).toContainText("SAE draws 4");
  const size = page.viewportSize()!;
  const b = await box(banner(page));
  expect(b.left).toBeGreaterThanOrEqual(0);
  expect(b.right).toBeLessThanOrEqual(size.width);
  expect(b.top).toBeGreaterThanOrEqual(0);
  expect(b.bottom).toBeLessThanOrEqual(size.height);
  expect(Math.abs(b.left + b.width / 2 - size.width / 2)).toBeLessThan(2);
  expect(b.height).toBeGreaterThanOrEqual(44);
  await shoot(page, testInfo, "889", "crisis");
  // Well past a beat's own length it is still there, and the decision is still held back.
  // (The page's own clock runs on: the check is that a beat's timer ends nothing here.)
  await page.evaluate(() => new Promise((done) => setTimeout(done, 2000)));
  await expect(banner(page)).toBeVisible();
  await expect(decisionButtons(page)).toHaveCount(0);
  await banner(page).click();
  await expect(banner(page)).toHaveCount(0);
  await expect(beatLine(page)).toHaveCount(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
});

test("Escape passes the crisis banner and ends the move", async ({ page }) => {
  await open(page, "normal");
  await play(page, "crisis");
  await expect(banner(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(banner(page)).toHaveCount(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
});

test("a tech race attempt moves the marker with the number drawn, and a failed one shakes it", async ({
  page,
}, testInfo) => {
  await open(page, "slow");
  await play(page, "techOk");
  await expect(page.locator(".tech-draw")).toHaveText("Drew 5");
  await expect.poll(() => running(page, ".tech-marker")).toBeGreaterThan(0);
  await expectStripWhole(page);
  await expect(beatLine(page)).toHaveCount(0);
  await expect(page.locator(".tech-draw")).toHaveCount(0);
  await play(page, "techFail");
  await expect(page.locator(".tech-draw")).toHaveText("Drew 3");
  await expect(page.locator(".tech-marker[data-failed]")).toHaveCount(1);
  await expect.poll(() => running(page, ".tech-marker")).toBeGreaterThan(0);
  await expectStripWhole(page);
  await shoot(page, testInfo, "889", "tech");
  await expect(page.locator(".tech-draw")).toHaveCount(0);
});

test("Skip shows the new values at once with nothing moving", async ({ page }) => {
  const start = await open(page, "slow");
  await play(page, "escalation");
  await expect(beatLine(page)).toBeVisible();
  await page.getByTestId("move-skip").click();
  await expect(beatLine(page)).toHaveCount(0);
  await expect(page.locator(".esc-segment[data-on='true']")).toHaveCount(start.escalation + 3);
  expect(await running(page, ".esc-segment, .esc-segments")).toBe(0);
  await expect(page.locator(".esc-segment[data-move]")).toHaveCount(0);
});

test("at Instant the new values show at once and nothing moves", async ({ page }) => {
  await open(page, "instant");
  for (const kind of ["score", "escalation", "crisis", "techOk"] as const) {
    await play(page, kind);
    await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
    await expect(swing(page)).toHaveCount(0);
    expect(await running(page, ".track-marker, .esc-segment, .esc-segments, .tech-marker")).toBe(0);
  }
});

test("with reduced motion the new values show at once, with a steady highlight and nothing moving", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const start = await open(page, "slow");
  await play(page, "score");
  await expect(marker(page)).toHaveAttribute("data-changed", "true");
  await expect(beatLine(page)).toHaveCount(0);
  await expect(swing(page)).toHaveCount(0);
  expect(await marker(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  expect(await running(page, ".track-marker")).toBe(0);
  await play(page, "escalation");
  await expect(page.locator(".esc-segments")).toHaveAttribute("data-changed", "true");
  await expect(page.locator(".esc-segment[data-on='true']")).toHaveCount(start.escalation + 3);
  expect(await page.locator(".esc-segments").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  expect(await running(page, ".esc-segment, .esc-segments")).toBe(0);
});
