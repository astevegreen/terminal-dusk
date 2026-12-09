// The pages around online play in each era's theme (#785), at both sizes, as far as the end-to-end build reaches them
// without the local stack. The bars test page (e2e/bars/) draws the real Watch and Online game views from a real frame
// shown as in Era 1, 2 or 3 (`?era=`); there, watching live, the deadline ring round the emblem of the side to move,
// and the online deadline line in the menu keep their text whole and their tap targets large, and the fixed pieces keep
// their boxes in every theme. Opening a page mid-era starts no animation but the excused ones. Watching from a watch
// link (the watching/ test page, whose fake server's game is in Era 1) and an era's scoring and its total in Era 1's
// theme (the scoring/ test page) are checked too. No page sets `data-theme`: each view chooses it from the frame's era.
// What these pages can't reach, a live era start while watching or playing online, is in eraSwitchOnline.test.tsx.
// A watcher stepped back across an era start (the bars page's `?seen`) wears the older era's theme, page and game alike.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { menuButton, menuBody, openMenu } from "./menu.ts";
import type { ScoringPage } from "./scoring/scoring.tsx";
import { movedAcrossThemes } from "./states/compareBoxes.ts";
import { themeNow } from "./states/eraSwitch.ts";
import { ERA_THEMES, inTheme, PAGE_STATES } from "./states/laterEraStates.ts";
import { checkState, finish, newRun } from "./states/stateChecks.ts";

const ERAS = ["era-1", "era-2", "era-3"] as const;
/** Animations that run on their own and may be running when a page opens (eraSwitch.ts). */
const EXCUSED = new Set(["terminal-blink", "dm-pulse-0", "dm-pulse-1", "dm-home-pulse"]);

/** The animations running now that are not excused, by name. */
const unexcused = async (page: Page): Promise<string[]> =>
  (
    await page.evaluate(() =>
      document.getAnimations().map((a) => (a instanceof CSSAnimation ? a.animationName : a.constructor.name)),
    )
  ).filter((name) => !EXCUSED.has(name));

/** Opens a bars page view in `era` and checks it wears that era's theme and starts nothing. */
async function openBars(page: Page, view: string, era: string, theme: string, ring = false): Promise<void> {
  await page.goto(`/e2e/bars/index.html?view=${view}&era=${era}${ring ? "&ring" : ""}`);
  await expect(page.locator(".game-top")).toBeVisible();
  expect(await themeNow(page), `${view} in ${era}`).toBe(theme);
  await page.evaluate(() => document.fonts.ready);
  expect.soft(await unexcused(page), `opening ${view} in ${era} starts no animation`).toEqual([]);
}

test("watching, the deadline ring and an era's scoring keep their text whole in each era's theme, and opening mid-era starts nothing", async ({
  page,
}, testInfo) => {
  // Eight small pages, about 20 s on a desktop PC; three times that for a slower CI machine.
  test.setTimeout(90_000);
  const run = newRun("era-pages");
  for (const [i, era] of ERAS.entries()) {
    const theme = ERA_THEMES[i]!;
    await openBars(page, "watch", era, theme);
    await checkState(page, testInfo, run, inTheme(theme, "watching live"));
    await openBars(page, "online-mine", era, theme, true);
    // The frame is the opening pick, which both sides make at once, so both are to move and both have a ring.
    await expect(page.locator(".game-top .side-ring")).toHaveCount(2);
    await checkState(page, testInfo, run, inTheme(theme, "deadline ring"));
    // The deadline line, the longest the views write, shows whole: no "…" is cut into it (#785, onlineBars.e2e.ts).
    await openMenu(page);
    await expect(
      menuBody(page)
        .getByText(/deadline/i)
        .first(),
    ).toBeVisible();
    await checkState(page, testInfo, run, inTheme(theme, "deadline line in the menu"));
    await menuButton(page).click();
    await expect(menuBody(page)).toBeHidden();
  }
  expect.soft(movedAcrossThemes(run, ["watching live", "deadline ring"], ERA_THEMES)).toEqual([]);

  await page.goto("/e2e/watching/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  expect(await themeNow(page)).toBe("terminal");
  expect.soft(await unexcused(page), "opening a watch link starts no animation").toEqual([]);
  await checkState(page, testInfo, run, inTheme("terminal", "watching from a watch link"));

  // Era 1's scoring, which a live game too shows in Era 1's theme until Continue (ScoringWalk.tsx, #785).
  await page.goto("/e2e/scoring/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  expect(await themeNow(page)).toBe("terminal");
  await page.evaluate(() => (window as unknown as { scoringPage: ScoringPage }).scoringPage.score(false));
  const card = page.getByTestId("scoring-card");
  await expect(card).toBeVisible();
  await checkState(page, testInfo, run, inTheme("terminal", "era scoring"));
  for (let region = 0; region < 6; region++)
    await card.getByRole("button", { name: region === 5 ? "Show the total" : "Next region" }).click();
  await expect(page.getByTestId("scoring-total")).toBeVisible();
  await checkState(page, testInfo, run, inTheme("terminal", "era scoring total"));
  await finish(testInfo, run, PAGE_STATES);
});

test("a watcher stepped back across an era start sees the older era's theme on the page as well as the game (#785)", async ({
  page,
}) => {
  /** The page's theme and the game screen's. */
  const themes = async () => ({
    page: await page.locator("main.game-page").getAttribute("data-theme"),
    game: await themeNow(page),
  });
  const bottom = page.locator(".game-bottom");
  for (const [i, era] of ERAS.entries()) {
    if (i === 0) continue;
    const theme = ERA_THEMES[i]!;
    await page.goto(`/e2e/bars/index.html?view=watch&era=${era}&seen`);
    await expect(page.getByTestId("map-area")).toBeVisible();
    expect(await themes(), `following, in ${era}`).toEqual({ page: theme, game: theme });
    await bottom.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.locator("main.game-page")).toHaveAttribute("data-theme", ERA_THEMES[0]!);
    expect(await themes(), `stepped back from ${era}`).toEqual({ page: ERA_THEMES[0], game: ERA_THEMES[0] });
    await bottom.getByRole("button", { name: "Last", exact: true }).click();
    await expect(page.locator("main.game-page")).toHaveAttribute("data-theme", theme);
    expect(await themes(), `back at the newest, in ${era}`).toEqual({ page: theme, game: theme });
  }
});
