import { expect, test } from "@playwright/test";
import { answerOnce, gameOverLine, liftedCard, nextDecision, questionOf, stripChips } from "./answer.ts";
import { answerToTheEnd } from "./finishGame.ts";
import { menuClick, openDetails } from "./menu.ts";
import { openOwnerGame, playOpening } from "./start.ts";

// The side picker's notes, in a player's words (#912).
const SIX_REGION_MAP_NOTE =
  "First deck, the base game: 10 turns. The Thaw (Era 1) starts, The Shock (Era 2) joins on turn 4, The Fracture (Era 3) on turn 6";
const FREE_MAP_NOTE = "The free game: The Thaw (Era 1, 1991–2001) only, 3 turns";

test("play against the AI: pick LIO and tap through a whole game against the worker AI", async ({ page }) => {
  test.setTimeout(180_000);
  // The full game is an owner's (#686). This game is against Easy, to check the choice is kept for the next game
  // (#508); that a new player meets Medium is home.e2e.ts's.
  await openOwnerGame(page, "Play against the AI", "Easy");
  // The game against the AI deals the real first deck on the six-region map (SIX_REGION_MAP_NOTE in
  // packages/host/src/firstDeck.ts), not the developer fixture that test mode keeps.
  await expect(page.getByText(SIX_REGION_MAP_NOTE, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();

  // Each answer is the decision's own button, or a card's lifted from the hand strip (L6, #486).
  await answerToTheEnd(page);
  const gameOver = gameOverLine(page);
  await expect(gameOver).toBeVisible();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  // Only the free game ends with the Full Game offer (#668).
  await expect(page.getByRole("region", { name: "The Full Game" })).toHaveCount(0);

  // The log is in the drawer the hand strip's Log button opens (L9, #489; #770); its Close button shuts it again.
  await page.getByRole("button", { name: "Log", exact: true }).click();
  const log = await page.getByTestId("log").innerText();
  expect(log).toMatch(/^LIO /m);
  expect(log).toMatch(/^SAE /m);
  await page.getByRole("dialog", { name: "Game log" }).getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByTestId("log")).toBeHidden();
  // The finished game can be watched back, and Close returns to it.
  await menuClick(page, "Watch replay");
  await expect(page.getByText(/^Move 1 of \d+$/)).toBeVisible();
  // The replay's Details panel names the difficulty, as the game's does (#493).
  await openDetails(page);
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details.getByText("AI difficulty: Easy", { exact: true })).toBeVisible();
  await details.getByRole("button", { name: "Close", exact: true }).click();
  await menuClick(page, "Close");
  await expect(gameOver).toBeVisible();
  await menuClick(page, "New game");
  await expect(page.getByRole("button", { name: "Play as SAE" })).toBeVisible();
  // The difficulty last chosen is still chosen on the home panel, behind the side picker's Back button (#769).
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Easy" })).toBeChecked();
});

for (const tier of ["Easy", "Medium", "Hard"]) {
  test(`against the AI, choosing ${tier} starts a game whose Details name ${tier} (#508)`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: tier }).check();
    await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)", exact: true }).click();
    await page.getByRole("button", { name: "Play as SAE" }).click();
    // The first decision is answered by both sides at once, so it shows before the AI has played. Answer until the
    // log has a line of the AI's own (it plays LIO), which proves the worker AI made at this tier answers.
    const aiPlayed = page.getByTestId("log").getByText(/^LIO /);
    for (let step = 0; step < 20 && (await aiPlayed.count()) === 0; step++) {
      await nextDecision(page);
      await answerOnce(page);
    }
    await expect(aiPlayed.first()).toBeAttached();
    await nextDecision(page);
    await openDetails(page);
    await expect(
      page.getByRole("dialog", { name: "Game details" }).getByText(`AI difficulty: ${tier}`, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  });
}

test("against the AI, the side picker says who each side is and each card shows its rules when lifted", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)", exact: true }).click();
  await expect(page.getByText("LIO (Liberal International Order): The US-led bloc of real states.")).toBeVisible();
  await expect(
    page.getByText("SAE (Strategic Authoritarian Entente): Russia and China as one unified side."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(page.getByTestId("status-bar")).toContainText("You play LIO (Liberal International Order)");
  // The hands are dealt at turn 1, after the opening (#1073).
  await playOpening(page);
  const chips = stripChips(page);
  await expect(chips.first()).toBeVisible();
  const count = await chips.count();
  // Every card, lifted from the hand strip (L6, #486), shows its player text from its card file under its name, with
  // its exact rules text one tap away (#918), so no card shows a name alone.
  for (let i = 0; i < count; i++) {
    await chips.nth(i).click();
    const text = liftedCard(page).locator(".card-player-text");
    await expect(text).toBeVisible();
    expect((await text.innerText()).trim().length).toBeGreaterThan(10);
    await expect(liftedCard(page).locator(".card-rules-full .hand-card-rules")).toHaveCount(1);
  }
});

test("the free Era 1 game starts from the home screen and plays its 3 turns to the end (L12)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  // The free game is played on the six-region map, as its note says (#767).
  await expect(page.getByText(FREE_MAP_NOTE, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  await answerToTheEnd(page);
  await expect(gameOverLine(page)).toBeVisible();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
});

test("the 2025-2027 game starts from the home screen and plays its 11 turns to the end (#601)", async ({ page }) => {
  test.setTimeout(240_000);
  await openOwnerGame(page, "Play the 2025-2027 game", "Easy");
  await expect(page.getByText(/^The 2025-2027 game: 11 turns/)).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  await answerToTheEnd(page, 600);
  await expect(gameOverLine(page)).toBeVisible();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "The Full Game" })).toHaveCount(0);
});

test("the AI's difficulty is kept after a reload (L11)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("radio", { name: "Medium" })).toBeChecked();
  await page.getByRole("radio", { name: "Hard" }).check();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Hard" })).toBeChecked();
});
