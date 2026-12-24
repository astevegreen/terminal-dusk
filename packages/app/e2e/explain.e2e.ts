// Tap to explain (owner, 24 Dec 2026), at 844x390 and 1280x800 (the two projects) and on a phone held upright: the
// score track, Escalation and Credibility each open a panel that is whole on the screen with nothing in it to scroll,
// no button lies over another's middle, "closed" on the map opens Escalation's by finger and by mouse alike, and a
// number deck's list says what it is for. Set EXPLAIN_SHOTS to a folder to save each open panel.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expectFits, expectNoPageScroll, expectTapTargets } from "./measure.ts";
import { startSixRegionGame } from "./start.ts";

const WHAT = ["Score track", "Escalation", "Credibility"] as const;
const button = (page: Page, what: string) => page.getByRole("button", { name: `What does ${what} mean?` });
const panel = (page: Page, what: string) => page.getByRole("dialog", { name: what, exact: true });

async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env["EXPLAIN_SHOTS"];
  if (dir) await page.screenshot({ path: `${dir}/explain-${name}-${page.viewportSize()!.width}.png` });
}

/** The strip's buttons whose own middle another thing covers. */
const coveredInStrip = (page: Page): Promise<string[]> =>
  page.locator(".game-top button:visible").evaluateAll((all) =>
    all
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return top === null || !el.contains(top);
      })
      .map((el) => el.getAttribute("aria-label") ?? el.textContent ?? ""),
  );

/** Writes "closed" on the first region that closes, as Escalation 3 does (RegionLabel.tsx). */
const closeFirst = (page: Page): Promise<void> =>
  page.locator('.dm-region[data-region="eastern-europe-central-asia"] .dm-label').evaluate((label) => {
    const tag = document.createElement("span");
    tag.className = "dm-label-closed";
    tag.textContent = "closed";
    label.append(tag);
  });

async function checkPanels(page: Page): Promise<void> {
  await shoot(page, "strip");
  expect(await coveredInStrip(page)).toEqual([]);
  await expectTapTargets(page);
  for (const what of WHAT) {
    await button(page, what).click();
    await expect(panel(page, what)).toBeVisible();
    await expect(page.locator(".explain-panel")).toHaveCount(1);
    await expectFits(page, panel(page, what));
    await expectNoPageScroll(page);
    await shoot(page, what);
    await page.keyboard.press("Escape");
    await expect(panel(page, what)).toBeHidden();
    await expect(button(page, what)).toBeFocused();
  }
}

test("each piece of the strip says what it means in a panel that fits", async ({ page }) => {
  await startSixRegionGame(page, 1);
  await checkPanels(page);
});

test('"closed" on the map says why, with a mouse and with a finger, and does not zoom', async ({ page }) => {
  const map = await startSixRegionGame(page, 1);
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await closeFirst(page);
  const tag = map.locator(".dm-label-closed");
  await tag.click();
  await expect(panel(page, "Escalation")).toContainText("Eastern Europe and Central Asia closes at 3");
  await shoot(page, "closed");
  await panel(page, "Escalation").getByRole("button", { name: "Close" }).click();
  await expect(panel(page, "Escalation")).toBeHidden();
  await tag.dispatchEvent("click", { pointerType: "touch" });
  await expect(panel(page, "Escalation")).toBeVisible();
  await expect(page.locator(".dm-world")).toHaveAttribute("data-whole", "true");
});

test("a number deck's list says what the deck is for, and fits", async ({ page }) => {
  await startSixRegionGame(page, 1);
  const list = page.getByTestId("deck-list");
  // At the project's own size, then on the smallest phone.
  for (const size of [page.viewportSize()!, { width: 568, height: 320 }]) {
    await page.setViewportSize(size);
    await page.getByTestId("deck-lio").click();
    await expect(list).toContainText("LIO draws a number here");
    await expectFits(page, list);
    await page.getByTestId("deck-world").click();
    await expect(list).toContainText("Used instead of a side's own deck");
    await expectFits(page, list);
    await shoot(page, "deck");
    await page.keyboard.press("Escape");
  }
});

test.describe("on a phone held upright", () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test("each panel fits, and no button covers another", async ({ page }) => {
    await startSixRegionGame(page, 1);
    await checkPanels(page);
  });
});
