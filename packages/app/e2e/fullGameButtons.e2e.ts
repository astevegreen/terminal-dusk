// The home menu's way to the purchase (owner, 27 Dec 2026): one plain entry, "The Full Game", last, for a player who does
// not own it, which opens the offer; the games against the AI carry no tag and no lock. An owner (the e2e/owner test
// page) has no such entry. Run at both configured sizes (844x390 first); screenshots are saved in the test's output
// folder.
import { expect, test } from "@playwright/test";
import { offerOn, openOffer } from "./fullGameOffer.ts";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import { OWNER_PAGE } from "./start.ts";

const AI_GAMES = ["Play against the AI", "Play 1991 to 2027", "Play a short game: The Thaw (Era 1)"];

test("a free player's home has every game unlocked and one entry for the Full Game", async ({ page }, testInfo) => {
  await page.goto("/");
  for (const name of [...AI_GAMES, "The Full Game"]) {
    const entry = page.getByRole("button", { name, exact: true });
    await expect(entry).toBeEnabled();
    await expect(entry).toBeInViewport({ ratio: 1 });
    expect((await box(entry)).height, `${name} height`).toBeGreaterThanOrEqual(44);
  }
  // Said once, by its own entry, and by no game's.
  await expect(page.locator(".home-panel").getByText("Full Game")).toHaveCount(1);
  const scrolls = await page
    .locator(".home-panel")
    .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
  expect(scrolls, "how far the panel scrolls, down and across").toEqual([0, 0]);
  await expectNoPageScroll(page);
  await shoot(page, testInfo, "free-eras", "free-home");
});

test("The Full Game opens the offer, which promises online games, saved AI games, ranked and replays, and Back returns home", async ({
  page,
}, testInfo) => {
  const offer = await openOffer(page);
  await expect(offer).toContainText(
    "Play up to 20 online games at once, keep up to 20 unfinished games against the AI, play ranked, keep your last 5 online replays, and save any replay to a file.",
  );
  await expect(offer).toContainText("Every game against the AI is free, in every era");
  await expect(offer).not.toContainText(/Era 1|ends|placeholder/i);
  const back = page.getByRole("button", { name: "Back", exact: true });
  for (const target of [offer.getByRole("button", { name: "Get the Full Game" }), back]) {
    await expect(target).toBeInViewport({ ratio: 1 });
    expect((await box(target)).height).toBeGreaterThanOrEqual(44);
  }
  await expectNoPageScroll(page);
  await shoot(page, testInfo, "free-eras", "offer");
  await back.click();
  await expect(page.getByRole("button", { name: "Play online" })).toBeVisible();
  await expect(offerOn(page)).toHaveCount(0);
});

test("an owner has the same games and no Full Game entry", async ({ page }, testInfo) => {
  await page.goto(OWNER_PAGE);
  // The check of what the player owns has answered once its line is gone.
  await expect(page.getByText("Checking whether you own the Full Game")).toHaveCount(0);
  for (const name of AI_GAMES) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.locator(".home-panel").getByText("Full Game")).toHaveCount(0);
  await shoot(page, testInfo, "free-eras", "owner-home");
});
