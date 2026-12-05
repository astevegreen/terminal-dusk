// The screens outside a game and the page around one wear an era theme (#784), at both configured sizes (844x390 and
// 1280x800). Every row of screenList.ts: its root carries data-theme, set by the app (the test sets none), and the
// theme's look reaches it: its backing, its text colour and font, and a button's backing, border and text. The page
// around a game follows the game's era (the coach and the Full Game offer in each era). Stylesheets are empty in Vitest,
// so only a browser sees any of this. Screenshots go to SHOTS_DIR when it is set.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerOnce, decisionOrGameOver, questionOf, walkToGameOverPanel } from "./answer.ts";
import { valueOf, themeSettings } from "./contrastList.ts";
import { parseColour } from "./cssReader.ts";
import { fixRandom } from "./start.ts";
import { ALL_ROWS } from "./screenList.ts";

type Theme = "terminal" | "newsDesk" | "dashboard";

/** A theme's setting as a colour: the last colour of a backing (a gradient is laid over it). */
const colourSetting = (theme: Theme, name: string): string => {
  const value = valueOf(themeSettings(theme), name);
  return /(rgba?\([^)]*\)|#[0-9a-f]{3,8})\s*$/i.exec(value)?.[1] ?? value;
};
const fontSetting = (theme: Theme): string => valueOf(themeSettings(theme), "--game-font");
const plainFont = (font: string): string => font.replaceAll(/["'\s]/g, "");

/** The page's computed value of a property of `target`. */
const computed = (target: Locator, property: string): Promise<string> =>
  target.first().evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), property);

async function expectColour(target: Locator, property: string, expected: string, what: string): Promise<void> {
  const want = parseColour(expected);
  const got = parseColour(await computed(target, property));
  expect(want, `${what}: ${expected} is a colour`).not.toBeNull();
  expect(got, `${what}: the page's ${property}`).not.toBeNull();
  expect([got!.r, got!.g, got!.b], what).toEqual([want!.r, want!.g, want!.b]);
  expect(got!.a, `${what} alpha`).toBeCloseTo(want!.a, 1);
}

/** The element wears the theme's lettering and text colour. */
async function expectLettering(target: Locator, theme: Theme, what: string): Promise<void> {
  await expectColour(target, "color", colourSetting(theme, "--game-fg"), `${what} text colour`);
  expect(plainFont(await computed(target, "font-family")), `${what} font`).toBe(plainFont(fontSetting(theme)));
}

/** A button wears the theme's button: backing, border and text. */
async function expectButton(button: Locator, theme: Theme, what: string): Promise<void> {
  await expectColour(button, "background-color", colourSetting(theme, "--game-button-bg"), `${what} backing`);
  await expectColour(button, "border-top-color", colourSetting(theme, "--game-edge"), `${what} border`);
  await expectColour(button, "color", colourSetting(theme, "--game-fg"), `${what} text`);
}

async function shoot(page: Page, name: string): Promise<void> {
  if (!process.env.SHOTS_DIR) return;
  const viewport = page.viewportSize()!;
  const file = name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase();
  await page.screenshot({ path: `${process.env.SHOTS_DIR}/${file}-${viewport.width}x${viewport.height}.png` });
}

for (const row of ALL_ROWS)
  test(`${row.name} wears Era 1's theme, set by the app`, async ({ page }) => {
    await row.open(page);
    const root = page.locator(row.root).first();
    await expect(root).toBeVisible();
    expect(await root.getAttribute("data-theme"), "data-theme").toBe("terminal");
    if (row.panel)
      await expectColour(
        page.locator(row.panel),
        "background-color",
        colourSetting("terminal", "--game-panel-bg"),
        "the panel's backing",
      );
    else await expectColour(root, "background-color", colourSetting("terminal", "--game-bg"), "the root's backing");
    await expectLettering(root, "terminal", "the root");
    if (row.button) {
      await expect(page.locator(row.button).first()).toBeVisible();
      await expectButton(page.locator(row.button), "terminal", "a button");
    }
    await shoot(page, row.name);
  });

for (const [era, theme] of [
  ["era-1", "terminal"],
  ["era-2", "newsDesk"],
  ["era-3", "dashboard"],
] as const)
  test(`the coach and the Full Game offer wear the game's theme in ${era}`, async ({ page }) => {
    await page.goto(`/e2e/screens/index.html?view=around&era=${era}`);
    const root = page.locator("main.game-page");
    expect(await root.getAttribute("data-theme")).toBe(theme);
    const coach = page.locator(".tutorial-coach");
    await expectColour(coach, "background-color", colourSetting(theme, "--game-panel-bg"), "the coach's backing");
    await expectColour(coach, "border-top-color", colourSetting(theme, "--game-edge"), "the coach's frame");
    await expectLettering(coach, theme, "the coach");
    await expectButton(coach.getByRole("button", { name: "Next" }), theme, "the coach's Next");
    const offer = page.getByRole("region", { name: "The Full Game" });
    await expectLettering(offer, theme, "the offer");
    const buy = offer.getByRole("button", { name: "Get the Full Game" });
    await expectColour(buy, "background-color", colourSetting(theme, "--game-button-bg"), "the offer's button backing");
    await expectColour(buy, "color", colourSetting(theme, "--game-disabled-fg"), "the offer's disabled button text");
    await shoot(page, `coach-and-offer-${era}`);
  });

test("the tutorial's own coach wears the terminal theme", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tutorial", exact: true }).click();
  const coach = page.locator(".tutorial-coach");
  await expect(coach.getByRole("button").first()).toBeVisible();
  expect(await page.locator("main.game-page").getAttribute("data-theme")).toBe("terminal");
  await expectColour(coach, "background-color", colourSetting("terminal", "--game-panel-bg"), "the coach's backing");
  await expectLettering(coach, "terminal", "the coach");
  await expectButton(coach.getByRole("button").first(), "terminal", "the coach's first button");
  await shoot(page, "tutorial-coach");
});

test("the Full Game offer at the end of the free game wears the game's theme", async ({ page }) => {
  test.setTimeout(240_000);
  await fixRandom(page, 668);
  await page.goto("/");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  const gameOver = page.getByTestId("status-bar").getByText(/^Game over: /);
  for (let step = 0; step < 300 && !(await gameOver.isVisible()); step++) {
    await decisionOrGameOver(page);
    if (await gameOver.isVisible()) break;
    await answerOnce(page);
  }
  await walkToGameOverPanel(page);
  const offer = page.getByRole("dialog", { name: "Game over" }).getByRole("region", { name: "The Full Game" });
  await expect(offer).toBeVisible();
  await expectLettering(offer, "terminal", "the offer");
  // Readable whether or not it can be tapped (#912): the era's panel under the offer and its button colours, which
  // the contrast list (#783) checks at 4.5:1, not the browser's grey.
  await expectColour(offer, "background-color", colourSetting("terminal", "--game-panel-bg"), "the offer's backing");
  const buy = offer.getByRole("button", { name: "Get the Full Game" });
  await expectColour(buy, "background-color", colourSetting("terminal", "--game-button-bg"), "the buy button backing");
  await expectColour(buy, "border-top-color", colourSetting("terminal", "--game-edge"), "the buy button border");
  await expectColour(buy, "color", colourSetting("terminal", "--game-disabled-fg"), "the disabled buy button text");
  await expectButton(
    page.getByRole("dialog", { name: "Game over" }).getByRole("button", { name: "New game" }),
    "terminal",
    "the panel's New game",
  );
  await shoot(page, "full-game-offer");
});
