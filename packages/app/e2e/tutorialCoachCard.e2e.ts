// The tutorial's coach and the open card (#1106; docs/design/screen-layout.md, "Tutorial coach": clear of open cards,
// and #1081: nothing lies over the coach's words). At every box and tip of a whole free lesson, at a phone, a laptop and
// a large screen, with the card open and folded and with "Why?" open and closed: nothing lies over the panel's words or
// buttons, the panel covers no button the box may ask for and not the card's name or text, and after OK the card's
// History and Full rules can be reached again.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerButtons, answerOnce, decisionOrGameOver, gameOverLine, liftedCard, stripChips } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { coveredAfterOk, coveredNow, settled } from "./coachCover.ts";
import { QHD_MONITOR } from "./sizes.ts";
import { fixRandom, instantMoves } from "./start.ts";

// Three long tests, each with its own page and server: side by side, they don't hold up a CI group whose other worker is idle.
test.describe.configure({ mode: "parallel" });

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});

const coach = (page: Page) => page.locator(".tutorial-coach");
const button = (page: Page, name: string) => coach(page).getByRole("button", { name, exact: true });

/** What the screen shows that a new check is for: the coach's words and the card in play. */
const shownNow = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const words = (selector: string): string => document.querySelector(selector)?.textContent ?? "";
    return [
      words(".tutorial-coach .coaching-title"),
      words(".tutorial-coach .coaching-text"),
      words(".game-played .hand-card-name"),
    ].join(" | ");
  });

/** Checks the screen as it is, then with "Why?" open. */
async function checkBothWhys(page: Page, where: string, found: string[]): Promise<void> {
  await settled(page);
  found.push(...(await coveredNow(page)).map((what) => `${where}: ${what}`));
  if (!(await button(page, "Why?").isVisible())) return;
  // Sent to the button itself: whether a finger would reach it is what the check reports.
  await button(page, "Why?").dispatchEvent("click");
  await settled(page);
  found.push(...(await coveredNow(page)).map((what) => `${where}, Why? open: ${what}`));
  await button(page, "Why?").dispatchEvent("click");
  await settled(page);
}

/** Lifts a card from the hand that answers the waiting decision, when one does, checks, and puts it back. */
async function checkLifted(page: Page, where: string, found: string[]): Promise<void> {
  const count = await stripChips(page).count();
  for (let i = 0; i < count; i++) {
    const chip = stripChips(page).nth(i);
    await chip.click();
    if ((await answerButtons(liftedCard(page)).and(page.locator(":enabled:not([aria-disabled='true'])")).count()) > 0) {
      await checkBothWhys(page, `${where}, card lifted`, found);
      found.push(...(await coveredAfterOk(page)).map((what) => `${where}, card lifted, after OK: ${what}`));
      await chip.click();
      return;
    }
    await chip.click();
  }
}

/** Every state of one box or tip: the card as it is, folded and open again, or a card lifted from the hand. */
async function checkStep(page: Page, where: string, found: string[]): Promise<void> {
  await checkBothWhys(page, where, found);
  const played = page.locator('[data-testid="played-card"]:visible');
  const tab = page.getByTestId("played-tab");
  if ((await played.count()) > 0) {
    found.push(...(await coveredAfterOk(page)).map((what) => `${where}, after OK: ${what}`));
    await page.keyboard.press("Escape");
    await expect(tab).toBeVisible();
    await checkBothWhys(page, `${where}, card folded`, found);
    await tab.locator(".played-tab-name").dispatchEvent("click");
    await expect(played).toBeVisible();
  } else if ((await tab.count()) === 0) {
    await checkLifted(page, where, found);
  }
}

const screens = [
  { name: "phone", size: { width: 844, height: 390 }, scale: 2 },
  { name: "laptop", size: { width: 1280, height: 800 }, scale: 1 },
  { name: "large screen", size: QHD_MONITOR, scale: 1 },
];

for (const screen of screens) {
  test(`on a ${screen.name} the coach and the open card never cover each other, at every box and tip (#1106)`, async ({
    browser,
  }, testInfo) => {
    // The screens are listed here, so the project's own size would only repeat them.
    test.skip(testInfo.project.name !== "desktop 1280x800", "each screen is made below, once");
    test.setTimeout(400_000);
    const context = await browser.newContext({ viewport: screen.size, deviceScaleFactor: screen.scale });
    const page = await context.newPage();
    await instantMoves(page);
    await fixRandom(page, 647);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Tutorial" }).click();
    await expect(coach(page)).toBeVisible();

    const found: string[] = [];
    const seen = new Set<string>();
    const over = gameOverLine(page);
    for (let step = 0; step < 200 && !(await over.isVisible()); step++) {
      await decisionOrGameOver(page);
      if (await over.isVisible()) break;
      // The coach waits until the player closes the Lead cards panel (from turn 2).
      const leads = page.getByTestId("opening-panel");
      if (await leads.isVisible()) await leads.getByRole("button", { name: "Continue" }).click();
      await settled(page);
      const now = await shownNow(page);
      if (!seen.has(now) && (await coach(page).locator(".coaching-text").isVisible())) {
        seen.add(now);
        await checkStep(page, now.slice(0, 70), found);
      }
      await answerOnce(page);
    }
    await expect(over).toBeVisible();
    expect(seen.size, "boxes and tips checked").toBeGreaterThanOrEqual(9);
    expect(found).toEqual([]);
    await context.close();
  });
}
