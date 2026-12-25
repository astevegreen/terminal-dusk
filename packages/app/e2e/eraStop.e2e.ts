// The Era 1 stop (#686), in a browser at each project's size (844x390 first): an owner (the e2e/owner test page) plays the
// same buttons past Era 1 and never sees it. The free game's own button is freeGameOffer.e2e.ts's (#668).
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import { answerOnce, decisionOrGameOver, gameOverLine, questionOf } from "./answer.ts";
import { OWNER_PAGE, fixRandom, gentleAi } from "./start.ts";

const GAMES = [
  {
    button: "Play against the AI",
    game: "The base game, all three eras,",
    full: /^First deck, the base game: 10 turns/,
    turns: 10,
  },
  { button: "Play 1991 to 2027", game: "The 1991 to 2027 game", full: /^The 1991 to 2027 game: 11 turns/, turns: 11 },
] as const;
/** A seed whose games against the gentler Easy go on past Era 1: on the map the score track can end one before (6 did
 *  until #1090). */
// Played on the frozen deck (frozenDeck.ts), so a card change does not move the game.
const PAST_ERA_1_SEED = 7;

/** Opens `button`'s game from the page at `url`, against the Easy AI as LIO, once the note above it is the one. */
async function start(page: Page, url: string, button: string, note: string | RegExp): Promise<void> {
  await page.goto(url);
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText(note, { exact: typeof note === "string" })).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
}

/** Answers decisions until `done`, or the game ends. */
async function playUntil(page: Page, done: () => Promise<boolean>): Promise<void> {
  const gameOver = gameOverLine(page);
  for (let step = 0; step < 150; step++) {
    await decisionOrGameOver(page);
    if ((await gameOver.isVisible()) || (await done())) return;
    await answerOnce(page);
  }
  throw new Error("the game went on for more than 150 answers");
}

const offer = (page: Page) => page.getByRole("region", { name: "The Full Game" });

for (const game of GAMES) {
  test(`an owner: "${game.button}" runs past Era 1 with no offer`, async ({ page }) => {
    test.setTimeout(180_000);
    await fixRandom(page, PAST_ERA_1_SEED);
    await gentleAi(page);
    await start(page, OWNER_PAGE, game.button, game.full);
    const status = page.getByTestId("status-bar");
    await expect(status).toContainText("Opening"); // the opening runs before turn 1 (#1078)
    const pastEra1 = new RegExp(`Turn 4 of ${game.turns}`);
    await playUntil(page, async () => pastEra1.test(await status.innerText()));
    await expect(status).toContainText(pastEra1);
    await expect(offer(page)).toHaveCount(0);
    await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  });
}
