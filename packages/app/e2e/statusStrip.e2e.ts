// The status strip and the thin banner (#770; docs/design/screen-layout.md), at 844x390 and 1280x800 (and 1920x1080
// with the desktop size). The strip reads from the left: menu, LIO, turn and era, score track, tech race, Escalation, SAE, with
// the middle group centred on the screen. Every decision's question reads in the banner under it; between prompts the
// newest log line shows there for 4 seconds. The menu, the log (from the Log button on the hand strip or from that
// line) and Details open one at a time and give the keyboard back to what opened them. A screenshot of each state is
// saved in the test's output folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerOnce, countryButtons, yourDecision } from "./answer.ts";
import { box, coveredOnMap, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { logButton, menuBody, menuButton } from "./menu.ts";
import { isLarge, sizesFor, uiScale } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";
import { change, FIRST, openStripPage, SECOND, sent } from "./stripPage.ts";

const promptOf = (page: Page): Locator => page.getByTestId("prompt");
const lineOf = (page: Page): Locator => page.getByTestId("ticker");
const detailsButton = (page: Page): Locator => menuBody(page).getByRole("button", { name: "Details" });
const logDrawer = (page: Page): Locator => page.getByRole("dialog", { name: "Game log", includeHidden: true });
const detailsPanel = (page: Page): Locator => page.getByRole("dialog", { name: "Game details", includeHidden: true });
const answers = (page: Page): Locator => page.getByTestId("decision");

/** Whether a tap at the middle of `target` reaches it. */
const hit = (target: Locator): Promise<boolean> =>
  target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top !== null && el.contains(top);
  });

const STRIP_ORDER = [
  ".game-menu-button",
  '.side-chip[data-side="lio"]',
  ".game-status",
  ".track-score",
  ".track-tech",
  ".track-escalation",
  '.side-chip[data-side="sae"]',
];

test("the strip is slim, reads menu, LIO, turn and era, score, Escalation, SAE, with the middle centred", async ({
  page,
}, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page);
    const strip = page.locator(".game-top");
    expect((await box(strip)).height).toBeLessThanOrEqual(isLarge(size) ? 52 * uiScale(size) + 0.5 : 44);
    let right = 0;
    for (const selector of STRIP_ORDER) {
      const part = strip.locator(selector);
      await expect(part, selector).toBeInViewport({ ratio: 1 });
      const b = await box(part);
      expect(b.left, selector).toBeGreaterThanOrEqual(right - 0.5);
      expect(b.top, selector).toBeGreaterThanOrEqual(-0.5);
      expect(b.bottom, selector).toBeLessThanOrEqual((await box(strip)).bottom + 0.5);
      right = b.right;
    }
    const middle = await box(strip.locator(".strip-middle"));
    expect(Math.abs((middle.left + middle.right) / 2 - size.width / 2)).toBeLessThanOrEqual(2);
    await expect(strip.getByText(isLarge(size) ? "Turn 1 of 10" : "Turn 1/10", { exact: true })).toBeInViewport();
    // The strip's buttons are the menu's, the tech race track's (#882) and the three that explain a piece (explain.tsx):
    // the ticker and the page's own items have left it.
    await expect(strip.locator("button:visible")).toHaveCount(5);
    await expect(strip.locator(".explain-button:visible")).toHaveCount(3);
    await expect(strip.locator(".track-tech button:visible")).toHaveCount(1);
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    await shoot(page, testInfo, "770", "strip");

    // What the strip has no room to show is one tap further, in Details.
    await menuButton(page).click();
    await expect(menuBody(page)).toBeVisible();
    await shoot(page, testInfo, "770", "menu");
    await detailsButton(page).click();
    await expect(detailsPanel(page).locator(".game-this-game")).toContainText(
      "You play LIO (Liberal International Order)",
    );
  }
});

test("a lead card's, a play's and a country decision's questions read in the thin banner", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page, 7);
  const prompt = promptOf(page);
  await expect(prompt).toContainText("LIO: pick a lead card — Tap a card to see what you can do with it.");
  expect((await box(prompt)).top).toBeCloseTo((await box(page.locator(".game-top"))).bottom, 0);
  const seen = new Set<string>();
  for (let step = 0; step < 60 && seen.size < 2; step++) {
    await yourDecision(page).waitFor();
    const question = prompt.locator(".decision-question");
    await expect(question).toBeInViewport({ ratio: 1 });
    // In full, never cut short, and not repeated above the hand.
    const [scrollWidth, clientWidth] = await question.evaluate((el) => [el.scrollWidth, el.clientWidth] as const);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    await expect(answers(page).locator(".decision-question")).toHaveCount(0);
    const text = (await question.textContent())!;
    if (text.includes("play a card for its event or its points") && !seen.has("play")) {
      seen.add("play");
      await shoot(page, testInfo, "770", "prompt-play");
    }
    if ((await countryButtons(page).count()) > 0 && !seen.has("country")) {
      expect(text).toContain("Tap a glowing country on the map.");
      seen.add("country");
      await shoot(page, testInfo, "770", "prompt-country");
    }
    await answerOnce(page);
  }
  expect([...seen].sort()).toEqual(["country", "play"]);
});

test("yes or no, an extra play's Pass, a refused answer and the AI's refusal show and answer", async ({
  page,
}, testInfo) => {
  await openStripPage(page);
  const prompt = promptOf(page);

  await change(page, { ask: "yesNo" });
  await expect(prompt).toContainText("LIO: yes or no?");
  for (const name of ["Yes", "No"])
    expect(await hit(answers(page).getByRole("button", { name, exact: true }))).toBe(true);
  await expectTapTargets(page);
  // The yes/no is the big decision card (#776), which lies over the map's foot as a lifted card does.
  await expect(answers(page).locator(".decision-card")).toBeVisible();
  await shoot(page, testInfo, "770", "prompt-yes-no");
  await answers(page).getByRole("button", { name: "Yes", exact: true }).click();
  expect(await sent(page)).toEqual([{ kind: "yesNo", yes: true }]);

  await change(page, { refusal: "stale_seq" });
  await expect(prompt.getByRole("alert")).toHaveText("Refused: stale_seq");
  await expect(prompt.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await shoot(page, testInfo, "770", "refused");
  // The next answer clears it, as the session does.
  await change(page, { refusal: null, ask: "extraPlay" });
  await expect(prompt.getByRole("alert")).toHaveCount(0);

  await expect(prompt).toContainText("LIO: Hypersonics extra play, or pass");
  const pass = answers(page).getByRole("button", { name: "Pass", exact: true });
  expect(await hit(pass)).toBe(true);
  // The slim card, one line, leaves the map room: no country or region name lies under it (or under the banner).
  await expect(answers(page)).toBeVisible();
  await expect.poll(() => coveredOnMap(page)).toEqual([]);
  await pass.click();
  expect((await sent(page)).at(-1)).toEqual({ kind: "pass" });

  await change(page, { ask: null, aiRefusal: "illegal" });
  await expect(prompt.getByRole("alert")).toHaveText("AI refused: illegal");
  await expect(prompt.getByRole("alert")).toBeInViewport({ ratio: 1 });
});

test("between prompts the newest log line shows for 4 seconds, and a new prompt replaces it at once", async ({
  page,
}, testInfo) => {
  await openStripPage(page);
  const line = lineOf(page);
  await expect(line).toHaveCount(0);

  await change(page, { log: [FIRST] });
  await expect(line).toHaveText(FIRST);
  await expect(line.locator(".game-ticker-mark svg")).toHaveCount(1);
  await expect(line).toBeInViewport({ ratio: 1 });
  expect((await box(line)).height).toBeGreaterThanOrEqual(44);
  // The line's tall button never covers the menu.
  expect(await hit(menuButton(page))).toBe(true);
  await shoot(page, testInfo, "770", "newest-line");
  await page.clock.runFor(3900);
  await expect(line).toHaveCount(1);
  await page.clock.runFor(200);
  await expect(line).toHaveCount(0);
  await expect(promptOf(page)).toBeEmpty();

  // A newer line starts its own 4 seconds; a prompt takes its place without waiting for them.
  await change(page, { log: [FIRST, SECOND] });
  await expect(line).toHaveText(SECOND);
  await change(page, { ask: "yesNo" });
  await expect(line).toHaveCount(0);
  await expect(promptOf(page)).toContainText("LIO: yes or no?");
});

test("the Log button and the newest line open the log by tap and keyboard, and get the keyboard back", async ({
  page,
}, testInfo) => {
  await openStripPage(page);
  await change(page, { log: [FIRST] });
  const drawer = logDrawer(page);
  for (const opener of [logButton(page), lineOf(page)]) {
    await opener.click();
    await expect(drawer).toBeVisible();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(drawer.getByRole("listitem")).toHaveText([FIRST]);
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
    // By keyboard, closed with Escape.
    await page.keyboard.press("Enter");
    await expect(drawer).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
  }
  // The line stays while its log is open, however long that is.
  await lineOf(page).click();
  await page.clock.runFor(10_000);
  await expect(lineOf(page)).toHaveCount(1);
  await shoot(page, testInfo, "770", "log");
});

test("the menu, the log and Details open one at a time and close on Escape or a tap outside", async ({ page }) => {
  await openStripPage(page);
  await change(page, { log: [FIRST] });
  const open = async (): Promise<boolean[]> => [
    await menuBody(page).isVisible(),
    await logDrawer(page).isVisible(),
    await detailsPanel(page).isVisible(),
  ];

  await menuButton(page).click();
  await expect.poll(open).toEqual([true, false, false]);
  await logButton(page).click();
  await expect.poll(open).toEqual([false, true, false]);
  await menuButton(page).click();
  await expect.poll(open).toEqual([true, false, false]);
  await lineOf(page).click();
  await expect.poll(open).toEqual([false, true, false]);
  await menuButton(page).click();
  await detailsButton(page).click();
  await expect.poll(open).toEqual([false, false, true]);
  await logButton(page).click();
  await expect.poll(open).toEqual([false, true, false]);

  // Details gives the keyboard back to the Menu button, closed by Close or by Escape.
  for (const close of ["Close", "Escape"]) {
    await menuButton(page).press("Enter");
    await detailsButton(page).press("Enter");
    await expect(detailsPanel(page)).toBeFocused();
    if (close === "Escape") await page.keyboard.press("Escape");
    else await detailsPanel(page).getByRole("button", { name: "Close", exact: true }).press("Enter");
    await expect.poll(open).toEqual([false, false, false]);
    await expect(menuButton(page)).toBeFocused();
  }
  // The menu itself: Escape, or a tap outside it.
  await menuButton(page).press("Enter");
  await page.keyboard.press("Escape");
  await expect(menuBody(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
  await menuButton(page).click();
  await expect(menuBody(page)).toBeVisible();
  await page.locator(".game-top").click({ position: { x: page.viewportSize()!.width - 3, y: 3 } });
  await expect(menuBody(page)).toBeHidden();
});
