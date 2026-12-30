import { expect, test } from "@playwright/test";
import { playToGameOver } from "./finishGame.ts";
import { expectTapTargets, shoot } from "./measure.ts";
import { menuBody, menuClick, openDetails, openMenu } from "./menu.ts";

const SAVE = { name: "Save replay", exact: true } as const;

test("vs AI replay: a full first-deck game steps from the first step to the last and ends as the game did; an owner saves it to a file, and a player with no account opens it", async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  const endLine = await playToGameOver(page);
  expect(endLine).toMatch(/^Game over: .+, .+$/);

  await menuClick(page, "Watch replay");
  const status = page.getByTestId("status-bar");
  const step = page.locator(".replay-move");
  const next = page.getByRole("button", { name: "Forward", exact: true });

  // Step 1: both hands, the game still active, nothing to go back to.
  await expect(step).toHaveText(/^Move 1 of \d+$/);
  const total = Number(/of (\d+)$/.exec(await step.innerText())![1]);
  expect(total).toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: "Back", exact: true })).toBeDisabled();
  // Both hands are in the Hands button's sheet (#780).
  await page.getByRole("button", { name: /^Both hands, \d+ cards$/ }).click();
  const hands = page.getByRole("dialog", { name: "Both hands" });
  await expect(hands.getByText(/^LIO hand \(\d+\)$/)).toBeVisible();
  await expect(hands.getByText(/^SAE hand \(\d+\)$/)).toBeVisible();
  await hands.getByRole("button", { name: "Close", exact: true }).click();
  await expect(status.getByText("Game active")).toBeVisible();

  // Every step in order; no step before the last shows the result or the seed check.
  for (let k = 1; k < total; k++) {
    await expect(step).toHaveText(`Move ${k} of ${total}`);
    await expect(next).toBeEnabled();
    await expect(page.getByText("Game over")).toHaveCount(0);
    await expect(page.getByText("Seed checked")).toHaveCount(0);
    await next.click();
  }
  await expect(step).toHaveText(`Move ${total} of ${total}`);
  await expect(next).toBeDisabled();

  // The last step: the same result line as the end screen, and a seed check with a value.
  await expect(status.getByText(/^Game over: /)).toHaveText(endLine, { useInnerText: true });
  // The seed check is a line of the replay's own in the Details panel's This game (#780).
  await openDetails(page);
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details.getByText(/^Seed checked: \S+/)).toBeVisible();
  await details.getByRole("button", { name: "Close", exact: true }).click();
  await expect(status.getByText("Game active")).toHaveCount(0);

  // Phone and desktop: nothing scrolls sideways and every visible button is tall enough to tap.
  const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noSideScroll).toBe(true);
  await expectTapTargets(page);

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(step).toHaveText(`Move ${total - 1} of ${total}`);
  await page.getByRole("button", { name: "Last", exact: true }).click();
  await expect(step).toHaveText(`Move ${total} of ${total}`);

  // Save replay (the page's player owns the Full Game) downloads a file and says its name.
  await openMenu(page);
  const downloading = page.waitForEvent("download");
  await menuBody(page).getByRole("button", SAVE).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^terminal-dusk-\d{4}-\d\d-\d\d-\w+\.tdreplay$/);
  await expect(menuBody(page).getByText(`Look for ${download.suggestedFilename()}`)).toBeVisible();
  await expectTapTargets(page);
  await shoot(page, testInfo, "replay-file", "saved");
  const file = testInfo.outputPath("saved.tdreplay");
  await download.saveAs(file);

  // Close returns to the end screen, unchanged.
  await menuClick(page, "Close");
  await expect(page.getByTestId("status-bar").getByText(/^Game over: /)).toHaveText(endLine, { useInnerText: true });
  await openMenu(page);
  await expect(menuBody(page).getByRole("button", { name: "New game" })).toBeVisible();

  // The app itself, where nobody is signed in and nothing is owned: the file opens there and ends the same.
  await page.goto("/");
  await page.getByRole("button", { name: "Replays", exact: true }).click();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open a replay file" }).click();
  await (await choosing).setFiles(file);
  await expect(step).toHaveText(`Move 1 of ${total}`);
  await page.getByRole("button", { name: "Last", exact: true }).click();
  await expect(status.getByText(/^Game over: /)).toHaveText(endLine, { useInnerText: true });
  await openMenu(page);
  await expect(menuBody(page).getByRole("button", SAVE)).toHaveCount(0);
  await menuBody(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Replays" })).toBeVisible();
});
