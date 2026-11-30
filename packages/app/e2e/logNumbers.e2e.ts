// The log drawer's line numbers (#788's note, fixed with #774): run at both configured sizes, the list leaves room at
// its left for a three-digit number, so the scrolling box never cuts one off ("10." showed as "0." at 844x390).
import { expect, test } from "@playwright/test";
import { logButton } from "./menu.ts";
import { startSixRegionGame } from "./start.ts";

test("the log drawer shows its line numbers whole, up to three digits", async ({ page }) => {
  await startSixRegionGame(page);
  await logButton(page).click();
  const list = page.getByTestId("log").locator("ol");
  await expect(list).toBeVisible();
  const room = await list.evaluate((ol) => {
    const style = getComputedStyle(ol);
    // The widest three-digit number as the list draws it, with the space that follows a number.
    const probe = document.createElement("span");
    probe.textContent = "888. ";
    probe.style.whiteSpace = "pre";
    probe.style.fontVariantNumeric = "tabular-nums";
    ol.appendChild(probe);
    const number = probe.getBoundingClientRect().width;
    probe.remove();
    // From the scrolling box's left edge to where a line's text starts.
    const line = ol.querySelector("li")!.getBoundingClientRect().left;
    const edge = ol.closest('[data-testid="log"]')!.getBoundingClientRect().left;
    return { number, space: line - edge, padding: Number.parseFloat(style.paddingLeft) };
  });
  expect(room.number).toBeGreaterThan(0);
  expect(room.space).toBeGreaterThanOrEqual(room.number);
});
