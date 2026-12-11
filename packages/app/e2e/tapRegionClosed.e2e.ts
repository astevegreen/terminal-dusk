// tapRegion (mapTaps.ts) finds a region whether or not Escalation has closed it (#1030). A closed region's button is
// named "<name> (closed)"; looking for the bare name timed out in detailsPlaceTab.e2e.ts whenever a game had gone far
// enough to close Europe. Here the card test page closes the first region at Escalation 3, so it is not left to chance.
import { expect, test } from "@playwright/test";
import type { CardsPage } from "./cards/cards.tsx";
import { mapForm, tapRegion } from "./mapTaps.ts";

const REGION = "Eastern Europe and Central Asia";

test("a region Escalation has closed is tapped by its name and zooms in like any other", async ({ page }) => {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.show({ escalation: 3 }));
  const region = page.getByTestId("map-area").getByRole("button", { name: `${REGION} (closed)`, exact: true });
  await expect(region).toBeAttached();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  await tapRegion(page, REGION);
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
});
