// The newest log line (the ticker), the log drawer and the pulse (L9, #489; #770), run at both configured sizes
// (844x390 and 1280x800). After the AI moves in the six-region game, the thin banner under the status strip shows its
// newest log line and the countries its move touched pulse, or, with reduced motion, keep a steady outline; a new
// prompt takes the line's place. The line opens the full log in a drawer on the right, which closes on a tap outside,
// on Close and on Escape, by touch and by keyboard: checked on the strip test page, whose line stays while its clock
// is stopped. Screenshots of the line with a pulse and of the open drawer are saved in the test's output folder.
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { answerOnce, decisionOrGameOver, gameOverLine, questionOf } from "./answer.ts";
import { startSixRegionGame } from "./start.ts";
import { change, FIRST, openStripPage } from "./stripPage.ts";
import { expectTapTargets } from "./measure.ts";

const box = (locator: Locator): Promise<DOMRect> => locator.evaluate((el) => el.getBoundingClientRect().toJSON());
const tickerOf = (page: Page): Locator => page.getByTestId("ticker");
const drawerOf = (page: Page): Locator => page.getByRole("dialog", { name: "Game log", includeHidden: true });

/** The test page showing one log line in its banner. */
async function showLine(page: Page): Promise<void> {
  await openStripPage(page);
  await change(page, { log: [FIRST] });
  await expect(tickerOf(page)).toBeVisible();
}

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`l9-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

/** What the screen showed at one moment while SAE's line was on the ticker and some countries were touched. */
type Seen = {
  ticker: string;
  newest: string;
  log: string;
  touched: { id: string; animation: string; outline: string; width: string; designed: string }[];
};

/**
 * Watches every change the page draws, as the AI's moves go by faster than a test can look, and keeps each moment
 * when the ticker shows a line of SAE's and some countries are marked as touched.
 */
async function watchTheAi(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: Seen[] = [];
    (window as unknown as { l9Seen: Seen[] }).l9Seen = seen;
    // What the designed outline, 5 px wide, reads as on an element zoomed by `zoom`. The map draws a country larger
    // with CSS zoom where it has room (--dm-grow, markers.css), and the browser draws an outline in whole screen pixels,
    // then reports it divided by the zoom: at 1.25 the 5 px outline is 6 px on screen and reads "4.8px". The element
    // goes outside <body>, so adding it is not a change the observer sees.
    const designedAt = (zoom: string): string => {
      const sample = document.createElement("div");
      sample.style.cssText = `outline: 5px solid; zoom: ${zoom}`;
      document.documentElement.append(sample);
      const width = getComputedStyle(sample).outlineWidth;
      sample.remove();
      return width;
    };
    const look = (): void => {
      const ticker = document.querySelector(".game-ticker-line")?.textContent ?? "";
      const touched = [...document.querySelectorAll<HTMLElement>('.dm-marker[data-touched="true"]')].map((el) => {
        // The country as drawn: its plaque or its badge, whichever shows (#772).
        const drawn = [...el.querySelectorAll<HTMLElement>(".dm-plaque, .dm-badge")].find(
          (form) => getComputedStyle(form).display !== "none",
        );
        const s = getComputedStyle(drawn ?? el);
        return {
          id: el.dataset["country"]!,
          animation: s.animationName,
          outline: s.outlineStyle,
          width: s.outlineWidth,
          designed: designedAt(s.zoom),
        };
      });
      if (!ticker.startsWith("SAE ") || touched.length === 0) return;
      const log = document.querySelector('[data-testid="log"]');
      const newest = log?.querySelector("li:last-child")?.textContent ?? "";
      seen.push({ ticker, newest, log: log?.textContent ?? "", touched });
    };
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
  });
}

/** Plays LIO until the AI has been seen moving on the map, and returns what the screen showed then. */
async function untilTheAiMoved(page: Page): Promise<Seen> {
  await watchTheAi(page);
  const seen = (): Promise<Seen[]> => page.evaluate(() => (window as unknown as { l9Seen: Seen[] }).l9Seen);
  const over = gameOverLine(page);
  for (let step = 0; step < 150; step++) {
    await decisionOrGameOver(page);
    const found = await seen();
    if (found.length > 0) return found.at(-1)!;
    if (await over.isVisible()) break;
    await answerOnce(page);
  }
  throw new Error("the AI was never seen moving on the map");
}

test("after the AI moves, the ticker shows its log line and the countries it touched pulse", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page);
  const seen = await untilTheAiMoved(page);

  // The ticker showed the log's newest line, word for word.
  expect(seen.ticker).toBe(seen.newest);
  // Each touched country pulsed, and each is named in the log, so the pulse follows the moves the log tells. The log
  // names a country by its name (its marker's title), never by its id (L7, #487).
  for (const marker of seen.touched) {
    expect(marker.animation, marker.id).toMatch(/^dm-pulse-[01]$/);
    const name = await page.locator(`.dm-marker[data-country="${marker.id}"]`).getAttribute("title");
    expect(seen.log).toContain(` in ${name}`);
    expect(seen.log).not.toContain(` in ${marker.id}:`);
    expect(seen.log).not.toContain(` in ${marker.id} for`);
  }
  // And now, on LIO's turn, the question has taken the line's place in the banner.
  await expect(questionOf(page)).toBeVisible();
  await expect(tickerOf(page)).toHaveCount(0);
  await shoot(page, testInfo, "ticker-pulse");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the countries the AI touched get a steady outline instead of a pulse", async ({ page }) => {
    await startSixRegionGame(page);
    const seen = await untilTheAiMoved(page);
    for (const { designed, ...marker } of seen.touched) {
      expect(marker, marker.id).toEqual({ id: marker.id, animation: "none", outline: "solid", width: designed });
    }
  });
});

test("the newest line sits in the banner under the strip, see-through and a tap target tall, and opens the drawer on the right", async ({
  page,
}, testInfo) => {
  await showLine(page);
  const viewport = page.viewportSize()!;
  const ticker = tickerOf(page);
  const top = await box(page.locator(".game-top"));
  const tickerBox = await box(ticker);
  // In the thin banner, under the strip, which stays slim (at most 12% of the height), so the map loses one slim
  // line to it. The button is a tap target tall, reaching up from the line.
  await expect(page.getByTestId("prompt").getByTestId("ticker")).toBeVisible();
  expect(top.height).toBeLessThanOrEqual(viewport.height * 0.12);
  const face = await box(ticker.locator(".game-ticker-face"));
  expect(face.top).toBeGreaterThanOrEqual(top.bottom - 0.5);
  expect(face.height).toBeLessThanOrEqual(viewport.height * 0.08);
  expect(Math.abs((face.left + face.right) / 2 - viewport.width / 2)).toBeLessThanOrEqual(2);
  expect(tickerBox.height).toBeGreaterThanOrEqual(44);
  expect(tickerBox.width).toBeGreaterThanOrEqual(160);
  const alpha = await ticker.locator(".game-ticker-face").evaluate((el) => {
    const parts = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor)?.[1]?.split(/[\s,/]+/) ?? [];
    return parts.length === 4 ? Number(parts[3]) : 1;
  });
  expect(alpha).toBeLessThan(1);
  await expect(drawerOf(page)).toBeHidden();
  await expect(ticker).toHaveAttribute("aria-expanded", "false");

  await ticker.click();
  const drawer = drawerOf(page);
  await expect(drawer).toBeVisible();
  await expect(ticker).toHaveAttribute("aria-expanded", "true");
  await expect(drawer.getByRole("log", { name: "Log" })).toBeVisible();
  // About half the width, on the right, under the line: the left half of the map stays in sight. It slides in,
  // so it is measured once it has arrived, and the game has not moved sideways to show it.
  await expect.poll(async () => Math.round((await box(drawer)).right)).toBe(viewport.width);
  const drawerBox = await box(drawer);
  expect((await box(page.locator(".game"))).left).toBe(0);
  expect(await page.locator(".game").evaluate((el) => el.scrollLeft)).toBe(0);
  expect(drawerBox.left).toBeGreaterThanOrEqual(viewport.width * 0.4);
  expect(drawerBox.top).toBeGreaterThanOrEqual(face.bottom - 1);
  await expectTapTargets(page);
  await shoot(page, testInfo, "drawer");
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });

  test("the drawer opens from the ticker and closes on a tap outside it or on Close", async ({ page }) => {
    await showLine(page);
    const ticker = tickerOf(page);
    const drawer = drawerOf(page);

    await ticker.tap();
    await expect(drawer).toBeVisible();
    // A tap inside the drawer keeps it open.
    await drawer.getByRole("log").tap();
    await expect(drawer).toBeVisible();
    // A tap outside, here on SAE's side at the strip's right end, closes it. (The strip's middle lies under the
    // line's own tap target.)
    await page.locator('.side-chip[data-side="sae"]').tap();
    await expect(drawer).toBeHidden();
    await expect(ticker).toHaveAttribute("aria-expanded", "false");

    await ticker.tap();
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(drawer).toBeHidden();

    // A tap on the ticker while the drawer is open closes it too.
    await ticker.tap();
    await expect(drawer).toBeVisible();
    await ticker.tap();
    await expect(drawer).toBeHidden();
  });
});

test("by keyboard, the drawer opens from the ticker, takes the keyboard, and Escape closes it back to the ticker", async ({
  page,
}) => {
  await showLine(page);
  const ticker = tickerOf(page);
  const drawer = drawerOf(page);

  await ticker.focus();
  await page.keyboard.press("Enter");
  await expect(drawer).toBeVisible();
  await expect(drawer).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(drawer.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(ticker).toBeFocused();

  // Space opens it too, and Close puts the keyboard back on the ticker.
  await page.keyboard.press("Space");
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Close", exact: true }).press("Enter");
  await expect(drawer).toBeHidden();
  await expect(ticker).toBeFocused();
});
