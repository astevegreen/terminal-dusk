// Buying the Full Game on the web (#685), seen by a signed-in free player (e2e/buyer/): the buy button, the sentence
// about other platforms, Restore purchase and the gift code field, in the account area and on the offer the
// home menu opens, each at least 44 px to tap at phone and desktop sizes and on a phone held upright (375x667).
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { RETURN_DELAYS } from "../src/platform/webPurchaseReturn.ts";
import { ARRIVAL } from "../src/purchases/purchaseText.ts";
import { openOffer } from "./fullGameOffer.ts";
import { box, expectTapTargets, shoot } from "./measure.ts";
import { pageSize } from "./start.ts";

const BUYER_PAGE = "/e2e/buyer/index.html";
const UPRIGHT = { width: 375, height: 667 };
const NOTE = /^A purchase on the web does not unlock other platforms\./;

/** What a control is drawn in: its colours and its edge. */
const look = (control: Locator) =>
  control.evaluate((el) => {
    const { backgroundColor, color, borderTopColor, borderTopStyle, borderTopWidth, fontFamily } = getComputedStyle(el);
    return { backgroundColor, color, borderTopColor, borderTopStyle, borderTopWidth, fontFamily };
  });

/** The buy button, the sentence, Restore and the gift code field are shown, can be used and are 44 px to tap. */
async function expectPurchaseControls(page: Page, area: Locator): Promise<void> {
  const buy = area.getByRole("button", { name: "Get the Full Game" });
  await expect(buy).toBeEnabled();
  await expect(area.getByText(NOTE)).toBeVisible();
  await expect(area.getByRole("button", { name: "Restore purchase" })).toBeVisible();
  const field = area.getByRole("textbox", { name: "Redeem a gift code" });
  await expect(field).toBeVisible();
  expect((await box(field)).height).toBeGreaterThanOrEqual(44);
  const redeem = area.getByRole("button", { name: "Redeem", exact: true });
  await expect(redeem).toBeVisible();
  expect(await look(field), "the gift code box wears the screen's colours, as its button does").toEqual(
    await look(redeem),
  );
  await expectTapTargets(page);
  expect((await pageSize(page)).width).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("the account area sells the Full Game, restores it and takes a gift code (#685)", async ({ page }, testInfo) => {
  await page.goto(BUYER_PAGE);
  await page.getByRole("button", { name: "Play online" }).click();
  const account = page.getByRole("region", { name: "The Full Game" });
  await account.getByRole("button", { name: "Redeem", exact: true }).scrollIntoViewIfNeeded();
  await expectPurchaseControls(page, account);
  await shoot(page, testInfo, "purchases", "account");

  await page.setViewportSize(UPRIGHT);
  await account.getByRole("button", { name: "Redeem", exact: true }).scrollIntoViewIfNeeded();
  await expectPurchaseControls(page, account);
  await shoot(page, testInfo, "purchases", "account-upright");
});

test("Get the Full Game opens the server's checkout address on the app's own pay page (#685)", async ({ page }) => {
  await page.goto(BUYER_PAGE);
  await page.getByRole("button", { name: "Play online" }).click();
  await page.getByRole("button", { name: "Get the Full Game" }).click();
  await page.waitForURL("**/pay/?_ptxn=txn_test1");
  const back = page.getByRole("link", { name: "Back to the game" });
  await expect(back).toBeVisible();
  expect((await box(back)).height).toBeGreaterThanOrEqual(44);
});

test("the home menu's offer sells the Full Game, with Restore and a gift code (#685)", async ({ page }, testInfo) => {
  const offer = await openOffer(page, BUYER_PAGE);
  const buy = offer.getByRole("button", { name: "Get the Full Game" });
  const back = page.getByRole("button", { name: "Back", exact: true });
  for (const [name, size] of [
    ["offer", page.viewportSize()!],
    ["offer-upright", UPRIGHT],
  ] as const) {
    await page.setViewportSize(size);
    // Folded, the offer stays small: the buy button and Back are both on screen.
    await expect(buy).toBeInViewport({ ratio: 1 });
    await expect(back).toBeInViewport({ ratio: 1 });
    await shoot(page, testInfo, "purchases", name);
    await offer.getByText("Restore or redeem a gift code", { exact: true }).click();
    await offer.getByRole("button", { name: "Redeem", exact: true }).scrollIntoViewIfNeeded();
    await expectPurchaseControls(page, offer);
    await shoot(page, testInfo, "purchases", `${name}-open`);
    await offer.getByText("Restore or redeem a gift code", { exact: true }).click();
  }
});

test("back from paying, the home panel says so, fits, and nothing is for sale until the purchase is there", async ({
  page,
}, testInfo) => {
  await page.clock.install();
  await page.goto(`${BUYER_PAGE}?purchase=done`);
  const panel = page.locator(".home-panel");
  const expectSaidAndFits = async (words: string): Promise<void> => {
    await expect(page.getByText(words)).toBeVisible();
    await expect(page.getByRole("button", { name: "The Full Game", exact: true })).toHaveCount(0);
    expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight), "how far the panel scrolls").toBe(0);
    await expectTapTargets(page);
  };
  await expectSaidAndFits(ARRIVAL.waiting);
  await shoot(page, testInfo, "purchases", "home-arriving");

  await page.getByRole("button", { name: "Play online" }).click();
  const account = page.getByRole("region", { name: "The Full Game" });
  await expect(account.getByRole("button", { name: "Get the Full Game" })).toBeDisabled();
  await expect(account.getByText(ARRIVAL.waiting)).toBeVisible();
  await shoot(page, testInfo, "purchases", "account-arriving");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  // Each look waits for the one before to be answered.
  for (const delay of RETURN_DELAYS) await page.clock.runFor(delay + 100);
  await expectSaidAndFits(ARRIVAL.late);
  await expect(page.getByRole("button", { name: "Restore purchase" })).toBeVisible();
  await shoot(page, testInfo, "purchases", "home-late");
});

test("a payment outlives a reload, and a checkout left unpaid does not stop buying", async ({ page }) => {
  const offered = page.getByRole("button", { name: "The Full Game", exact: true });
  const offer = await openOffer(page, BUYER_PAGE);
  await offer.getByRole("button", { name: "Get the Full Game" }).click();
  await page.waitForURL("**/pay/?_ptxn=txn_test1");
  await page.goto(BUYER_PAGE);
  await expect(offered).toBeVisible();
  await expect(page.getByText(ARRIVAL.waiting)).toHaveCount(0);

  // The address the pay page comes back to once that checkout is paid.
  await page.goto(`${BUYER_PAGE}?purchase=done&txn=txn_test1`);
  await expect(page.getByText(ARRIVAL.waiting)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${BUYER_PAGE}$`));
  await page.reload();
  await expect(page.getByText(ARRIVAL.waiting)).toBeVisible();
  await expect(offered).toHaveCount(0);
});
