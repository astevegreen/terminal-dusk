// Every game against the AI that the home screen starts is played on the six-region map (#767;
// docs/design/screen-layout.md), run at both configured sizes (844x390 and 1280x800): each of the three buttons, for
// an owner (the e2e/owner test page) and for a free player (signed out), at each difficulty. A screenshot of each
// button's game is saved in the test's output folder.
import { expect, test } from "@playwright/test";
import { CHECKING } from "../src/entitlements/EntitlementNotice.tsx";
import { questionOf } from "./answer.ts";
import { expectNoPageScroll, shoot } from "./measure.ts";
import { OWNER_PAGE } from "./start.ts";

const FREE_NOTE = "The free game: The Thaw (Era 1, 1991–2001) only, 3 turns";
const FREE_BUTTON = "Play the free game: The Thaw (Era 1)";

/** Each home button against the AI, its short name, and how the owner's side picker's note starts. */
const GAMES = [
  { button: "Play against the AI", name: "base", owner: /^First deck, the base game: 10 turns/ },
  { button: "Play the 2025-2027 game", name: "2025-2027", owner: /^The 2025-2027 game: 11 turns/ },
  { button: FREE_BUTTON, name: "free", owner: FREE_NOTE },
] as const;

/** Each player, and the tag their Full Game buttons carry: a free player's say "Full Game" (#913). */
const PLAYERS = [
  { who: "an owner", name: "owner", url: OWNER_PAGE, tag: "" },
  { who: "a free player", name: "free-player", url: "/", tag: " Full Game" },
] as const;
/** The button's name as `player` reads it; the free game's own button has no tag. */
const named = (player: (typeof PLAYERS)[number], button: string): string =>
  button === FREE_BUTTON ? button : `${button}${player.tag}`;

for (const player of PLAYERS) {
  for (const game of GAMES) {
    // A free player's two Full Game buttons open the Full Game offer (#1103, fullGameButtons.e2e.ts), not a game.
    if (player.name !== "owner" && game.button !== FREE_BUTTON) continue;
    for (const tier of ["Easy", "Medium", "Hard"]) {
      test(`${player.who}: "${game.button}" against the ${tier} AI draws the six-region map`, async ({
        page,
      }, testInfo) => {
        await page.goto(player.url);
        await page.getByRole("radio", { name: tier }).check();
        await page.getByRole("button", { name: named(player, game.button), exact: true }).click();
        await expect(page.getByText(player.name === "owner" ? game.owner : FREE_NOTE)).toBeVisible();
        await expect(page.getByText(CHECKING)).toHaveCount(0);
        await page.getByRole("button", { name: "Play as LIO" }).click();
        await expect(questionOf(page)).toBeVisible();

        const map = page.getByTestId("map-area");
        await expect(map.locator(".dm-view")).toBeVisible();
        await expect(map.locator(".dm-region")).toHaveCount(6);
        await expect(map.locator(".dm-marker")).toHaveCount(42);
        await expect(map.locator(".dm-marker").first()).toBeVisible();
        await expect(page.locator(".game")).toHaveCount(1);
        await expect(page.locator(".game-no-map")).toHaveCount(0);
        await expect(map).not.toContainText("No map in this game");
        await expectNoPageScroll(page);
        if (tier === "Medium") await shoot(page, testInfo, "767", `${player.name}-${game.name}`);
      });
    }
  }

  test(`${player.who}: the home has one button against the AI, and none for the map alone`, async ({
    page,
  }, testInfo) => {
    await page.goto(player.url);
    const button = page.getByRole("button", { name: named(player, "Play against the AI"), exact: true });
    await expect(button).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Play the six-region map" })).toHaveCount(0);
    const size = (await button.boundingBox())!;
    expect(size.height).toBeGreaterThanOrEqual(44);
    expect(size.width).toBeGreaterThanOrEqual(44);
    await shoot(page, testInfo, "767", `${player.name}-home`);
  });
}
