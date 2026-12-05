// What a free game shows at its end (#647, #668), checked the same way in each test that plays one out.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { menuBody, menuButton, openMenu } from "./menu.ts";

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (a: Box, b: Box): boolean =>
  a.x >= b.x - 0.5 &&
  a.y >= b.y - 0.5 &&
  a.x + a.width <= b.x + b.width + 0.5 &&
  a.y + a.height <= b.y + b.height + 0.5;

/** The offer: its title and words with no placeholder wording (#912), and a buy button that cannot be tapped yet,
 *  44 px tall, on screen, with New game in the strip's menu (#770); the AI had no answer refused. In the game over
 *  panel the offer and its button stay inside the panel and clear of the result beside it (#912). */
export async function expectFullGameOffer(page: Page, inPanel = true): Promise<void> {
  // A game against the AI has the offer in its game over panel (#779); the tutorial keeps it under the game.
  const panel = page.getByRole("dialog", { name: "Game over" });
  const where = inPanel ? panel : page;
  const offer = where.getByRole("region", { name: "The Full Game" });
  await expect(offer.getByRole("heading", { name: "The Full Game" })).toBeVisible();
  await expect(offer.getByText(/^The free game ends after Era 1\. The Full Game plays on to 2025\.$/)).toBeVisible();
  await expect(offer).not.toContainText(/placeholder/i);
  const buy = offer.getByRole("button", { name: "Get the Full Game" });
  await expect(buy).toBeDisabled();
  const box = await buy.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  if (inPanel) {
    const [panelBox, resultBox, offerBox] = await Promise.all([
      panel.boundingBox(),
      panel.locator(".end-over-main").boundingBox(),
      offer.boundingBox(),
    ]);
    expect(inside(offerBox!, panelBox!), "the offer stays inside the game over panel").toBe(true);
    expect(inside(box!, offerBox!), "the buy button stays inside the offer").toBe(true);
    expect(overlaps(offerBox!, resultBox!), "the offer is clear of the result").toBe(false);
  }
  await openMenu(page);
  await expect(menuBody(page).getByRole("button", { name: "New game" })).toBeVisible();
  await menuButton(page).click();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
}
