// Zoomed into a region, nothing the screen draws over the map's edges lies over a country's plaque (#1087, #1034): not
// the region header along the top, not the move's notes (the "SAE's move: ..." line and the lasting chips) under it, not
// the picture's credit at the bottom, and not the status strip, the thin banner, the view buttons or the hand strip.
// Checked at every wheel step into the Middle East, then with the map zoomed all the way in at three places (the middle,
// the top left and the Middle East again), at 844x390 (screen density 2 and 3), 1280x800 and 2560x1440, in the opening
// at the first placement, where the notes show the rival's move.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answeredOrRefused, decisionButtons, questionIdOf, questionOf } from "./answer.ts";
import { wheelToDeepest } from "./deepZoom.ts";
import { playToGameOver } from "./finishGame.ts";
import { menuClick } from "./menu.ts";
import { mapForm } from "./mapTaps.ts";
import { fixRandom, openOwnerGame } from "./start.ts";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";

const BID = /bid in secret/;

/**
 * Every plaque on show whose box meets a cover, as "country under what"; and every plaque put aside (its marker's
 * `data-covered`) that meets no cover now, as "country put aside, under nothing": a mark left from an earlier view.
 */
const covered = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const boxOf = (el: Element): DOMRect => el.getBoundingClientRect();
    const sized = (el: Element): boolean => boxOf(el).width > 0 && boxOf(el).height > 0;
    const shown = (el: Element): boolean => sized(el) && getComputedStyle(el).visibility !== "hidden";
    const meets = (p: DOMRect, c: DOMRect): boolean =>
      p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top;
    const selectors = [
      ["header", ".dm-header"],
      ["notes", ".game > .move-notes > *"],
      ["chips", ".game > .lasting-dock > *"],
      ["credit", ".dm-credit"],
      ["status strip", ".game-top"],
      ["banner", ".game-prompt"],
      ["view buttons", ".dm-tools"],
      ["hand strip", ".game-strip"],
      ["replay controls", ".replay-controls"],
    ];
    const coversWhere = (keep: (el: Element) => boolean) =>
      selectors.flatMap(([label, selector]) =>
        [...document.querySelectorAll(selector!)].filter(keep).map((el) => [label!, boxOf(el)] as const),
      );
    const covers = coversWhere(shown);
    // The app puts a plaque aside under any cover with a size (coverPlaques.ts), shown or not.
    const anyCovers = coversWhere(sized);
    // On the screen at all: the map is drawn under the strips, so its box is the whole window.
    const inView = (p: DOMRect): boolean =>
      p.right >= 0 && p.left <= innerWidth && p.bottom >= 0 && p.top <= innerHeight;
    const markers = [...document.querySelectorAll<HTMLElement>(".dm-marker")]
      .map((m) => [m.dataset["country"], m.querySelector(".dm-plaque"), m.dataset["covered"] === "true"] as const)
      .filter(([, plaque]) => plaque !== null);
    const under = markers
      .filter(([, plaque]) => shown(plaque!) && inView(boxOf(plaque!)))
      .flatMap(([country, plaque]) =>
        covers.filter(([, c]) => meets(boxOf(plaque!), c)).map(([label]) => `${country} under ${label}`),
      );
    const stale = markers
      .filter(([, plaque, aside]) => aside && sized(plaque!) && !anyCovers.some(([, c]) => meets(boxOf(plaque!), c)))
      .map(([country]) => `${country} put aside, under nothing`);
    return [...under, ...stale];
  });

/**
 * The countries whose plaque is put aside (`data-covered`) and meets the replay controls and no other cover: what the
 * controls' own cover does. Without the controls in the covers such a plaque is not put aside and stays under them.
 */
const asideForControls = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const boxes = (selector: string): DOMRect[] =>
      [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0);
    const meets = (p: DOMRect, c: DOMRect): boolean =>
      p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top;
    const controls = boxes(".replay-controls");
    const others = boxes(
      ".dm-header, .dm-credit, .dm-tools, .game > .move-notes > *, .game > .lasting-dock > *, .game-top, .game-prompt, .game-strip",
    );
    return [...document.querySelectorAll<HTMLElement>('.dm-marker[data-covered="true"]')]
      .filter((m) => {
        const p = m.querySelector(".dm-plaque")!.getBoundingClientRect();
        return controls.some((c) => meets(p, c)) && !others.some((c) => meets(p, c));
      })
      .map((m) => m.dataset["country"] ?? "?");
  });

/** The plaques the map shows: none of them put aside under a cover. */
const shownPlaques = (area: Locator): Locator => area.locator(".dm-marker:not([data-covered]) .dm-plaque:visible");

/**
 * What is wrong with the plaques now, or []: any shown plaque under a cover, any plaque put aside under no cover, or
 * fewer than `least` plaques shown. The marks are put right a moment after the view settles, and until then plaques
 * still hidden from an earlier step of the zoom make "nothing is covered" true for want of plaques; so all are read
 * together, and a poll on this ends only when the marks fit the view and the plaques that show are clear of the covers.
 */
async function trouble(page: Page, area: Locator, least: number): Promise<string[]> {
  const under = await covered(page);
  const shown = await shownPlaques(area).count();
  return shown >= least ? under : [...under, `only ${shown} plaques shown, ${least} wanted`];
}

/** Wheels into the map over `country` one step at a time, checking after each that no plaque is under a cover. */
async function wheelInto(page: Page, country: string): Promise<void> {
  const area = page.getByTestId("map-area");
  const marker = (await area.locator(`.dm-marker[data-country="${country}"]`).boundingBox())!;
  await page.mouse.move(marker.x + marker.width / 2, marker.y + marker.height / 2);
  for (let step = 1; step <= 12; step++) {
    await page.mouse.wheel(0, -300); // NOSONAR: await in a loop, one wheel step after another
    // The view glides: wait until it has stopped before reading what is covered.
    await expect.poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange)).toBe("");
    // The plaques are put aside a moment after the view settles, so the check polls for it.
    await expect.poll(() => covered(page), { message: `into ${country}, after wheel step ${step}` }).toEqual([]); // NOSONAR: every step
  }
  expect((await mapForm(page)).whole).toBe(false);
  // Putting plaques aside is for the few under the edges: the others still show.
  await expect.poll(() => trouble(page, area, 3), { message: `into ${country}, once settled` }).toEqual([]);
}

/**
 * From the whole map, wheels all the way in over the place `at` of the map's box (shares of its width and height), and
 * checks there, with at least `least` plaques shown (`at` also says it).
 */
async function deepAt(page: Page, at: { x: number; y: number; least?: number | undefined }): Promise<void> {
  const area = page.getByTestId("map-area");
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  const view = (await area.locator(".dm-view").boundingBox())!;
  await wheelToDeepest(page, area, { x: view.x + view.width * at.x, y: view.y + view.height * at.y });
  await expect
    .poll(() => trouble(page, area, at.least ?? 1), { message: `all the way in at ${at.x}, ${at.y}` })
    .toEqual([]);
}

for (const size of SWEEP_SIZES) {
  test(`zoomed into the Middle East and all the way in, no plaque is under what the screen draws over the map, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000); // the Middle East wheel steps plus three deep passes: too long for 30 s on CI at 2560x1440
    const page = await sizedPage(browser, baseURL!, size);
    await openOwnerGame(page, "Play against the AI", "Easy");
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await expect(questionOf(page)).toContainText("bid in secret");
    // The highest bid wins (a tie bids again) and chooses to place second (#1097), so SAE's placings show in the notes
    // at LIO's first one.
    for (let n = 0; n < 20 && BID.test((await questionOf(page).textContent()) ?? ""); n++) {
      const asked = await questionIdOf(page); // NOSONAR: awaits in a loop, one bid after another
      await decisionButtons(page).last().click(); // NOSONAR
      await answeredOrRefused(page, asked); // NOSONAR
    }
    if (/won the bid/.test((await questionOf(page).textContent()) ?? "")) {
      await page.getByRole("button", { name: "Place second" }).click();
    }
    await expect(questionOf(page)).toContainText(/place 1 influence/);
    await expect(page.locator(".move-notes")).toContainText("move:");
    await wheelInto(page, "syria");
    // All the way in at the top left (0.15, 0.2) the view holds open sea and only plaques put aside under the strips
    // (Canada, Mexico, Cuba on the phone; Cuba at 1280x800), so once settled no plaque shows, and asking for one passed
    // only when the check read the screen before they were put aside (#1214's e2e (1)). A point a little further in
    // left Cuba so near the hand strip that the fonts of CI's Linux put it aside too. There no plaque need show; that
    // the marks fit the view (no plaque put aside under no cover) stands in for it.
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.15, y: 0.2, least: 0 },
      { x: 0.6, y: 0.45 },
    ]) {
      await deepAt(page, at); // NOSONAR: await in a loop, one place after another
    }
    await page.context().close();
  });
}

// The replay screen draws its step controls above the hand strip (#780): zoomed all the way in at three places, no plaque
// lies under them or any other cover. At two more places a plaque lies under the controls and nothing else (Brazil, South
// Africa), so the test fails if the controls are left out of the covers: that plaque must be put aside. One finished game,
// at the project's own size (phone and desktop).
test("the replay screen: zoomed all the way in, no plaque is under the step controls or any other cover", async ({
  page,
}) => {
  test.setTimeout(180_000); // a whole game against the AI first
  await fixRandom(page, 1);
  await playToGameOver(page);
  await menuClick(page, "Watch replay");
  await expect(page.locator(".replay-move")).toHaveText(/^Move 1 of \d+$/);
  await expect(page.locator(".replay-controls")).toBeVisible();
  for (const at of [
    { x: 0.5, y: 0.5 },
    { x: 0.05, y: 0.97 },
    { x: 0.3, y: 0.97 },
    { x: 0.3, y: 0.6, underControls: "brazil" },
    { x: 0.6, y: 0.8, underControls: "south-africa" },
  ]) {
    await deepAt(page, at); // NOSONAR: await in a loop, one place after another
    if (at.underControls !== undefined)
      await expect // NOSONAR: await in a loop
        .poll(() => asideForControls(page), { message: `${at.underControls} is put aside under the step controls` })
        .toContain(at.underControls);
  }
});
