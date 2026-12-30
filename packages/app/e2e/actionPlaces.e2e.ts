// Each action on the card in play keeps its place whether or not a tech race is offered (playtest round 6: Tech race
// goes at one tap, and it could push Place influence up a row and stand where it was). On the card test page
// (cards/cards.tsx), at a phone's and two large screens' sizes, in every era's theme, on a short and the longest card.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { PointsAction } from "@terminal-dusk/engine";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";

const show = (page: Page, change: CardsChange): Promise<void> =>
  page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), change);

type Place = { left: number; right: number; top: number; bottom: number };

/** Where each action's button stands on the card in play when the menu offers `actions`. */
async function places(page: Page, actions: PointsAction[]): Promise<Record<string, Place>> {
  await show(page, { ask: "menu", actions });
  return page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll(".game-played .lifted-choices button")].map((b) => {
        const { left, right, top, bottom } = b.getBoundingClientRect();
        return [b.textContent, { left, right, top, bottom }];
      }),
    ),
  );
}
const overlap = (a: Place, b: Place): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** The menus the engine offers without a tech race: "pass" only when neither placing nor an intervention is possible. */
const MENUS: PointsAction[][] = [
  ["place", "intervene", "realign"],
  ["place", "intervene"],
  ["place", "realign"],
  ["intervene", "realign"],
  ["place"],
  ["intervene"],
  ["realign", "pass"],
];
/** `actions` with the tech race where the engine lists it: before "pass", otherwise last. */
const withTech = (actions: PointsAction[]): PointsAction[] =>
  actions.at(-1) === "pass" ? [...actions.slice(0, -1), "techRace", "pass"] : [...actions, "techRace"];

/** Checks every menu on the card now in play: with and without a tech race, each action stands where it always does. */
async function expectPlacesKept(page: Page, onCard: string): Promise<void> {
  const all: Record<string, Place> = {};
  for (const actions of MENUS) {
    const where = `${onCard}, ${actions.join(" ")}`;
    const without = await places(page, actions); // NOSONAR: one menu after another
    const { "Tech race": tech, ...others } = await places(page, withTech(actions)); // NOSONAR
    expect(Object.keys(without), where).toHaveLength(actions.length);
    expect(others, where).toEqual(without);
    // In one place of its own, whatever else the menu offers.
    all["Tech race"] ??= tech!;
    expect(tech, where).toEqual(all["Tech race"]);
    for (const [name, place] of Object.entries(without)) {
      all[name] ??= place;
      expect(place, `${where}: ${name}`).toEqual(all[name]);
      expect(overlap(tech!, place), `${where}: ${name}`).toBe(false);
    }
  }
}

/** With SHOTS_DIR set, saves a picture of the card with all four actions. */
async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env["SHOTS_DIR"];
  if (dir === undefined) return;
  await places(page, ["place", "intervene", "realign", "techRace"]);
  await page.screenshot({ path: `${dir}/actions-${name}.png` });
}

for (const size of SWEEP_SIZES) {
  test(`offering a tech race moves no other action, and it stands where none of them does, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await sizedPage(browser, baseURL!, size);
    await page.goto("/e2e/cards/index.html");
    await expect(page.getByTestId("hand")).toBeVisible();
    const longest = await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.longest);
    for (const gameEra of ["era-1", "era-2", "era-3"]) {
      for (const card of ["e2-lio-013", longest]) {
        await show(page, { era: gameEra, gameEra, inPlay: [card] }); // NOSONAR: one card after another
        await page.evaluate(() => document.fonts.ready); // NOSONAR
        await expectPlacesKept(page, `${gameEra}, ${card}`); // NOSONAR
        // The longest card carries one line more, "Points now 3: 2 printed on the card".
        await expect(page.getByTestId("points-why")).toHaveCount(card === longest ? 1 : 0); // NOSONAR
        await shoot(page, `${size.width}-${size.scale}-${gameEra}-${card}`); // NOSONAR
      }
    }
    await page.context().close();
  });
}
