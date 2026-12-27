// The online lobby's open invites, on the test page of profileLobby/ (a fake server with five open invites, the most
// there can be): at the phone size (844x390) and the desktop sizes every button is a whole 44 px tap target, nothing
// scrolls sideways or is cut off, Copy and Cancel act on their own invite, and a list that can't be read leaves the
// rest of the lobby working.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expectTapTargets } from "./measure.ts";
import { sizesFor } from "./sizes.ts";

const PAGE = "/e2e/profileLobby/index.html";
const part = (page: Page) => page.getByRole("region", { name: "Open invites" });

const expectFits = async (page: Page): Promise<void> => {
  const { width } = page.viewportSize()!;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width);
  const cut = await part(page)
    .locator("button, li, div")
    .evaluateAll((all) =>
      all
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < 0 || r.right > window.innerWidth || el.scrollWidth > el.clientWidth + 1;
        })
        .map((el) => `${el.tagName} ${el.textContent}`),
    );
  expect(cut).toEqual([]);
};

test("the open invites are listed, copied and cancelled", async ({ page }) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await page.goto(PAGE);
    await expect(part(page).getByRole("listitem")).toHaveCount(5);
    await expectTapTargets(page);
    await expectFits(page);
    await page.getByRole("button", { name: "Copy code ABCD2345" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-copied", "ABCD2345");
    await page.getByRole("button", { name: "Cancel invite ABCD2345" }).click();
    await expect(part(page).getByRole("listitem")).toHaveCount(4);
    await expect(part(page)).not.toContainText("ABCD2345");
    for (const code of ["WMWMWMW2", "EFGH6789", "JKLM2345", "NPQR6789"])
      await page.getByRole("button", { name: `Cancel invite ${code}` }).click();
    await expect(part(page)).toContainText("You have no open invites.");
  }
});

for (const [mode, words] of [
  ["failed", "Cannot reach the server. Check your connection and try again."],
  ["old", "Your open invites cannot be shown yet. Their codes still work."],
] as const) {
  test(`a list that can't be read (${mode}) says so and leaves the lobby working`, async ({ page }) => {
    await page.goto(`${PAGE}?invites=${mode}`);
    await expect(part(page).getByRole("alert")).toHaveText(words);
    await expect(part(page).getByRole("button", { name: "Try again" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Create game" })).toBeEnabled();
    await expect(page.getByLabel("Invite code")).toBeEnabled();
    await expect(page.getByText("No games yet")).toBeVisible();
    await expectTapTargets(page);
    await expectFits(page);
  });
}
