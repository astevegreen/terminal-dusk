// The Full Game offer (#685) and where it is: the home menu's last entry, for a player who does not own the game, and
// at no game's end (owner, 27 Dec 2026). Not a test file.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** The offer, wherever it is drawn. */
export const offerOn = (page: Page): Locator => page.getByRole("region", { name: "The Full Game" });

/** Opens the offer from the home menu at `url`. */
export async function openOffer(page: Page, url = "/"): Promise<Locator> {
  await page.goto(url);
  await page.getByRole("button", { name: "The Full Game", exact: true }).click();
  const offer = offerOn(page);
  await expect(offer.getByRole("heading", { name: "The Full Game" })).toBeVisible();
  return offer;
}
