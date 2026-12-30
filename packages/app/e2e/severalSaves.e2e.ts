// Unfinished games against the AI in the real app and the browser's own storage (docs/design/screen-layout.md,
// "Continue game"): an owner's games are all kept and listed after a reload; a free player is asked before a new game
// takes the place of theirs. Screenshots are saved in the test's output folder.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, questionOf } from "./answer.ts";
import { shoot } from "./measure.ts";
import { OWNER_PAGE, pageSize } from "./start.ts";

const pickSide = async (page: Page, url: string, side: "LIO" | "SAE"): Promise<void> => {
  await page.goto(url);
  await page.getByRole("button", { name: "Play against the AI", exact: true }).click();
  await page.getByRole("button", { name: `Play as ${side}`, exact: true }).click();
};

/** Starts a game as LIO and answers its first question, so there is a move to lose. */
const playOneMove = async (page: Page, url: string): Promise<void> => {
  await pickSide(page, url, "LIO");
  await expect(questionOf(page)).toBeVisible();
  await answerOnce(page);
};

test("an owner's second game is kept beside the first, and both can be continued", async ({ page }, testInfo) => {
  await playOneMove(page, OWNER_PAGE);
  await pickSide(page, OWNER_PAGE, "SAE");
  await expect(questionOf(page)).toBeVisible();
  await page.goto(OWNER_PAGE);
  await page.getByRole("button", { name: "Play against the AI", exact: true }).click();
  await expect(page.getByText("You have 2 saved games, all under Continue game.")).toBeVisible();
  expect((await pageSize(page)).width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shoot(page, testInfo, "saves", "picker");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Continue game", exact: true }).click();
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("The base game. You play SAE.");
  await expect(rows.nth(1)).toContainText("The base game. You play LIO.");
  await shoot(page, testInfo, "saves", "list");
  await rows.nth(1).getByRole("button", { name: "Continue", exact: true }).click();
  await expect(questionOf(page)).toBeVisible();
});

test("a free player is asked before a new game takes the place of theirs", async ({ page }, testInfo) => {
  await playOneMove(page, "/");
  await pickSide(page, "/", "SAE");
  await expect(page.getByRole("heading", { name: "Start a new game?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep the saved game", exact: true })).toBeFocused();
  await shoot(page, testInfo, "saves", "question");
  await page.getByRole("button", { name: "Start a new game", exact: true }).click();
  await expect(questionOf(page)).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Continue game", exact: true }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("You play SAE.");
});
