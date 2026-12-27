// The gift code area in the home menu's Full Game offer on a phone held sideways (844x390): opening "Restore or redeem a
// gift code" must not push the panel's top or the answer off the screen (follow-up from #929). It runs on the buyer's
// test page (e2e/buyer/), where the Platform sells the game.
import { expect, test } from "@playwright/test";
import { openOffer } from "./fullGameOffer.ts";

test("opening the gift code area keeps the panel's top and the answer in view at 844x390", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const offer = await openOffer(page, "/e2e/buyer/index.html");
  const panel = page.locator(".home-panel");
  await offer.getByText("Restore or redeem a gift code", { exact: true }).click();
  await offer.getByRole("button", { name: "Restore purchase" }).click();
  const answer = offer.getByRole("status").or(offer.getByRole("alert")).first();
  await expect(answer).toBeVisible();

  // Taller than the screen allows: a person can scroll it (hidden overflow would cut off what lies past the edge, and
  // only a script could reach it).
  const room = await panel.evaluate((el) => ({
    taller: el.scrollHeight > el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
  }));
  if (room.taller) expect(["auto", "scroll"]).toContain(room.overflowY);
  const viewport = page.viewportSize()!;
  const panelBox = (await panel.boundingBox())!;
  expect(panelBox.y, "the panel's top is on screen").toBeGreaterThanOrEqual(0);
  expect(panelBox.y + panelBox.height, "the panel's bottom is on screen").toBeLessThanOrEqual(viewport.height);
  // Seen, not clipped away by the panel's edge: the answer was brought into view.
  await expect(answer).toBeInViewport({ ratio: 1 });
  await panel.evaluate((el) => el.scrollTo(0, 0));
  await expect(offer.getByRole("heading", { name: "The Full Game" })).toBeInViewport({ ratio: 1 });
});
