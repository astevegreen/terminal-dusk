// Whose turn it is at a glance (#771; docs/design/screen-layout.md, note 5 and principle 8), at 844x390 and 1280x800:
// each side's emblem at its end of the status strip, lit while it is to move and dimmed otherwise; the side to move's
// home box pulsing in its colour while its neighbours do not; an online deadline ring around each side to move,
// running down with the clock; and the thin banner naming whom the game waits on. With reduced motion nothing
// animates and the state still shows. A screenshot of each state is saved in the test's output folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { box, shoot } from "./measure.ts";
import { menuButton } from "./menu.ts";
import { isLarge } from "./sizes.ts";
import type { TurnPage, TurnState } from "./turn/turn.tsx";

const START = new Date("2030-01-01T00:00:00Z");

async function openTurnPage(page: Page): Promise<void> {
  await page.clock.install({ time: START });
  await page.goto("/e2e/turn/index.html");
  await expect(menuButton(page)).toBeVisible();
}

const show = (page: Page, state: TurnState, deadlineLeft?: number): Promise<void> =>
  page.evaluate(([s, d]) => (window as unknown as { turnPage: TurnPage }).turnPage.set(s, d), [
    state,
    deadlineLeft,
  ] as const);

const emblem = (page: Page, side: string): Locator => page.locator(`.game-top .side-emblem[data-side="${side}"]`);
const ring = (page: Page, side: string): Locator =>
  page.locator(`.game-top .side-mark[data-side="${side}"] .side-ring`);
const home = (page: Page, side: string): Locator => page.locator(`.dm-home[data-home="${side}"]`);
const waiting = (page: Page): Locator => page.getByTestId("prompt").getByTestId("waiting");

/** The CSS animation running on `target`, or "none". */
const animationOf = (target: Locator): Promise<string> => target.evaluate((el) => getComputedStyle(el).animationName);

/** What each side's emblem, ring and home box show. */
async function expectTurn(page: Page, toMove: { lio: boolean; sae: boolean }): Promise<void> {
  for (const side of ["lio", "sae"] as const) {
    await expect(emblem(page, side)).toBeInViewport({ ratio: 1 });
    await expect(emblem(page, side)).toHaveAttribute("data-lit", toMove[side] ? "true" : "false");
    await expect(ring(page, side)).toHaveCount(toMove[side] ? 1 : 0);
    expect(await animationOf(home(page, side)), side).toBe(toMove[side] ? "dm-home-pulse" : "none");
  }
}

test("each side's emblem, home box and deadline ring show whose turn it is, and the banner whom it waits on", async ({
  page,
}, testInfo) => {
  await openTurnPage(page);
  const size = page.viewportSize()!;
  const strip = page.locator(".game-top");

  await show(page, "mine", 0.5);
  await expectTurn(page, { lio: true, sae: false });
  await expect(waiting(page)).toHaveCount(0);
  await expect(ring(page, "lio")).toHaveAttribute("data-fill", "50");
  expect((await box(strip)).height).toBeLessThanOrEqual(isLarge(size) ? 52 : 44);
  await shoot(page, testInfo, "turn", "your-turn");

  await show(page, "rival", 0.5);
  await expectTurn(page, { lio: false, sae: true });
  await expect(waiting(page)).toHaveText("SAE is playing…");
  await shoot(page, testInfo, "turn", "rival-turn");

  await show(page, "opening", 0.5);
  await expectTurn(page, { lio: true, sae: true });
  await shoot(page, testInfo, "turn", "opening-pick");

  await show(page, "picked", 0.5);
  await expectTurn(page, { lio: false, sae: true });
  await expect(waiting(page)).toHaveText("SAE is playing…");
  await shoot(page, testInfo, "turn", "after-your-pick");

  // The countries next to SAE's home box never pulse, though they are many.
  const pulsing = await page
    .locator(".dm-marker *")
    .evaluateAll((all) => all.filter((el) => getComputedStyle(el).animationName === "dm-home-pulse").length);
  expect(pulsing).toBe(0);

  // The ring runs down with the clock: redrawn once a second, empty once the deadline has passed.
  await page.clock.fastForward("18:00:00");
  await expect(ring(page, "sae")).toHaveAttribute("data-fill", "25");
  await page.clock.fastForward("24:00:00");
  await expect(ring(page, "sae")).toHaveAttribute("data-fill", "0");
  await expect(page.locator('.side-mark[data-side="sae"] .side-ring-fill')).toHaveCount(0);

  // Against the AI there is no deadline, so no ring.
  await show(page, "rival");
  await expect(page.locator(".side-ring")).toHaveCount(0);
});

test("with reduced motion nothing animates, and the lit emblem, the home box and the ring still show", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openTurnPage(page);
  await show(page, "rival", 0.5);
  await expect(emblem(page, "sae")).toHaveAttribute("data-lit", "true");
  await expect(ring(page, "sae")).toHaveAttribute("data-fill", "50");
  expect(await animationOf(home(page, "sae"))).toBe("none");
  expect(await home(page, "sae").evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  const ringFill = page.locator('.side-mark[data-side="sae"] .side-ring-fill');
  expect(await ringFill.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  const running = await page.evaluate(() => document.getAnimations().length);
  expect(running).toBe(0);
  await shoot(page, testInfo, "turn", "reduced-motion");
});
