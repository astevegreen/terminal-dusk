// The home menu's Continue game screen in a real browser (docs/design/screen-layout.md, "Home menu screens"), on a test
// page (continue/) over a fake server: at the phone size (844x390) and the desktop sizes, each state shows its words,
// every button is a whole 44 px tap target, nothing scrolls sideways, and the keyboard reaches each game in order.
import { expect, test } from "@playwright/test";
import { testScreenStates } from "./screenStates.ts";

const PAGE = "/e2e/continue/index.html";

testScreenStates(PAGE, "Continue game", "continue", {
  list: "You play LIO, ranked. Your move.",
  otherRules: "The rules have changed since your saved game was played, so it cannot be continued.",
  empty: "Nothing to continue",
  failed: "Could not read your online games.",
  signedOut: "Sign in under Play online to see your online games.",
});

test("continue game list: online games newest first, the keyboard walks them, and each saved AI game opens", async ({
  page,
}) => {
  await page.goto(PAGE);
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(0)).toContainText("You play LIO, ranked. Your move.");
  await expect(rows.nth(1)).toContainText("You play SAE. Your move.");
  await expect(page.getByText("The 1991 to 2027 game. You play SAE. AI difficulty: Hard.")).toBeVisible();
  const open = page.getByRole("button", { name: "Open" });
  await open.nth(0).focus();
  await page.keyboard.press("Tab");
  await expect(open.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-opened", "match-1");
  await expect(rows.nth(4)).toContainText("The base game. You play LIO. AI difficulty: Easy. Last played");
  const resume = page.getByRole("button", { name: "Continue", exact: true });
  await resume.nth(1).click();
  await expect(page.locator("body")).toHaveAttribute("data-opened", "vsAi");
  await resume.nth(0).click();
  await expect(page.locator("body")).toHaveAttribute("data-opened", "vsAiFuture");
});
