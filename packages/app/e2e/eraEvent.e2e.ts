// An event that happens by itself when an era starts (#1106), on the game screen and in the Codex, at 844x390 and at
// 1280x800: after the scoring walk its panel shows whole with a 44 px Continue, then the side to place is asked over
// the map; its name in the log opens its words; the Codex lists it under Era 2. Its own test page shows a made-up
// event (eraEvent/eraEvent.tsx), which keeps these checks apart from the deck's words; the real event, September 11,
// is read in the Codex by codex.e2e.ts.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { shoot } from "./cardsPage.ts";

const PAGE = "/e2e/eraEvent/index.html";

/** Whether `el` shows whole: inside the window, with nothing to scroll to. */
const whole = (el: Locator): Promise<boolean> =>
  el.evaluate((node) => {
    const r = node.getBoundingClientRect();
    const inWindow = r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
    return inWindow && node.scrollHeight <= node.clientHeight + 1 && node.scrollWidth <= node.clientWidth + 1;
  });

async function reach(page: Page, viewer: "lio" | "sae"): Promise<Locator> {
  await page.goto(`${PAGE}?viewer=${viewer}`);
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await page.getByTestId("scoring-total").getByRole("button", { name: "Continue" }).click();
  const panel = page.getByTestId("era-event");
  await expect(panel).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return panel;
}

test("the event shows whole after the scoring, then the placing is asked", async ({ page }, testInfo) => {
  const panel = await reach(page, "sae");
  await expect(panel.getByRole("heading", { name: "The Long Test Summit" })).toBeVisible();
  expect(await whole(panel)).toBe(true);
  const go = panel.getByRole("button", { name: "Continue" });
  const box = (await go.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(go).toBeFocused();
  await shoot(page, testInfo, 1106, "era-event");
  await go.click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByTestId("prompt")).toContainText("SAE: place 1 influence (3 points left)");
  await expect(page.getByTestId("played-card")).toHaveCount(0);
  await shoot(page, testInfo, 1106, "era-event-placing");
});

test("the other side is told who places, and reads the event again from the log", async ({ page }, testInfo) => {
  const panel = await reach(page, "lio");
  await panel.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("prompt")).toContainText("Waiting for SAE to place (3 points left)", {
    timeout: 10_000,
  });
  await page.getByRole("button", { name: /^Log/ }).click();
  await shoot(page, testInfo, 1106, "era-event-log");
  await page.getByRole("button", { name: "The Long Test Summit: open the card" }).click();
  const face = page.locator(".game-lifted:not([hidden])").filter({ hasText: "Happens when Era 2 starts" });
  await expect(face).toBeVisible();
  expect(await whole(face)).toBe(true);
  await shoot(page, testInfo, 1106, "era-event-from-log");
});

test("the Codex lists it under Era 2, marked with when it happens", async ({ page }, testInfo) => {
  await page.goto(`${PAGE}?view=codex`);
  await page.getByRole("radio", { name: /Era 2/ }).check();
  const entry = page.getByRole("button", { name: "The Long Test Summit, happens when Era 2 starts" });
  await entry.click();
  const face = page.locator(".codex-face");
  await expect(face).toContainText("Happens when Era 2 starts");
  await page.evaluate(() => document.fonts.ready);
  expect(await face.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await shoot(page, testInfo, 1106, "era-event-codex");
});
