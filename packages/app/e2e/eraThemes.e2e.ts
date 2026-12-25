// The era themes (#481), run at both configured sizes (844x390 and 1280x800): a whole first-deck game against the AI,
// on the six-region map (#767), starts in the green-screen terminal of Era 1, turns into the news desk when Era 2 starts and into the data
// dashboard when Era 3 starts, and stays there to the end of the base game (which has no future cards since #575;
// the future cards' theme is covered by the unit tests eraTheme.test.ts and eraThemeScreen.test.tsx). Each theme's
// stylesheet really reaches the
// screen, and the layout is the same in every era: the status strip and the hand strip keep their size. A screenshot of
// each theme at each size is saved in the test's output folder and attached.
import { expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import { answerOnce, decisionOrGameOver, gameOverLine, questionOf } from "./answer.ts";
import { fixRandom, gentleAi, openOwnerGame } from "./start.ts";

/**
 * A seed whose game against the Easy AI, answered as below, reaches Era 3 at both sizes. On the map the score track
 * can end a game before Era 2 or Era 3. Played on the frozen deck (frozenDeck.ts), so a card change does not move the game. (Seed 6 did until the
 * opening before turn 1, #1073; 8 until the bid's winner chose its order, #1097; of seeds 9 to 30, only 12, 13, 16
 * and 27 reach Era 3 now.)
 */
const WHOLE_GAME_SEED = 12;

/** Each theme's furniture background, as its stylesheet in src/game/themes/ sets it. */
const BACKGROUND: Readonly<Record<string, string>> = {
  terminal: "#050a05",
  newsDesk: "#06163a",
  dashboard: "#15181d",
};

type Seen = { theme: string; background: string; top: number; strip: number };

async function look(page: Page): Promise<Seen> {
  return page.locator(".game").evaluate((el) => ({
    theme: el.getAttribute("data-theme") ?? "",
    background: getComputedStyle(el).getPropertyValue("--game-bg").trim(),
    top: el.querySelector(".game-top")!.getBoundingClientRect().height,
    strip: el.querySelector(".game-strip")!.getBoundingClientRect().height,
  }));
}

async function shoot(page: Page, testInfo: TestInfo, theme: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`l4-${theme}-${viewport.width}.png`);
  await page.screenshot({ path });
  // SHOTS_DIR keeps a copy outside the test output (for a pull request's screenshots).
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/${theme}-${viewport.width}.png` });
  await testInfo.attach(`${theme} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
}

test("each era wears its own theme: the terminal, then the news desk, then the dashboard, with the same layout", async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  await fixRandom(page, WHOLE_GAME_SEED);
  await gentleAi(page);
  await openOwnerGame(page, "Play against the AI", "Easy");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();

  const order: Seen[] = [];
  const gameOver = gameOverLine(page);
  for (let step = 0; step < 300; step++) {
    await decisionOrGameOver(page);
    if (await gameOver.isVisible()) break;
    const seen = await look(page);
    if (order.at(-1)?.theme !== seen.theme) {
      order.push(seen);
      await shoot(page, testInfo, seen.theme);
    }
    await answerOnce(page);
  }
  await expect(gameOver).toBeVisible();

  expect(order.map((s) => s.theme)).toEqual(["terminal", "newsDesk", "dashboard"]);
  for (const seen of order) expect(seen.background, seen.theme).toBe(BACKGROUND[seen.theme]);
  for (const seen of order.slice(1)) {
    expect(seen.top, `${seen.theme} top bar`).toBeCloseTo(order[0]!.top, 0);
    expect(seen.strip, `${seen.theme} hand strip`).toBeCloseTo(order[0]!.strip, 0);
  }
});
