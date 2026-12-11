// Zoomed into a region, nothing the map draws over its corners lies over a country's plaque (#1087): not the region
// header along the top, not the move's notes (the "SAE's move: ..." line and the lasting chips) under it, and not the
// picture's credit at the bottom. Checked at every wheel step into the Middle East, at 844x390 (screen density 2 and
// 3), 1280x800 and 2560x1440, in the opening at the first placement, where the notes show the rival's move.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answeredOrRefused, decisionButtons, questionIdOf, questionOf } from "./answer.ts";
import { mapForm } from "./mapTaps.ts";
import { openOwnerGame } from "./start.ts";

const BID = /bid a Contingency card in secret/;

const SIZES = [
  { name: "844x390 density 2", width: 844, height: 390, scale: 2 },
  { name: "844x390 density 3", width: 844, height: 390, scale: 3 },
  { name: "1280x800", width: 1280, height: 800, scale: 1 },
  { name: "2560x1440", width: 2560, height: 1440, scale: 1 },
];

/** Every plaque on show whose box meets the header, the notes or the credit, as "country under what". */
const covered = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const boxOf = (el: Element): DOMRect => el.getBoundingClientRect();
    const shown = (el: Element): boolean =>
      boxOf(el).width > 0 && boxOf(el).height > 0 && getComputedStyle(el).visibility !== "hidden";
    const covers = [
      ["header", ".dm-header"],
      ["notes", ".game > .move-notes > *"],
      ["credit", ".dm-credit"],
    ].flatMap(([label, selector]) =>
      [...document.querySelectorAll(selector!)].filter(shown).map((el) => [label!, boxOf(el)] as const),
    );
    const view = boxOf(document.querySelector(".dm-view")!);
    const inView = (p: DOMRect): boolean =>
      p.right >= view.left && p.left <= view.right && p.bottom >= view.top && p.top <= view.bottom;
    const plaques = [...document.querySelectorAll<HTMLElement>(".dm-marker")]
      .map((m) => [m.dataset["country"], m.querySelector(".dm-plaque")] as const)
      .filter(([, plaque]) => plaque !== null && shown(plaque) && inView(boxOf(plaque)));
    return plaques.flatMap(([country, plaque]) => {
      const p = boxOf(plaque!);
      return covers
        .filter(([, c]) => p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top)
        .map(([label]) => `${country} under ${label}`);
    });
  });

for (const size of SIZES) {
  test(`zoomed into the Middle East, no plaque is under the header, the move's notes or the credit, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL: baseURL!,
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale,
      storageState: {
        cookies: [],
        origins: [{ origin: baseURL!, localStorage: [{ name: "move.speed", value: "instant" }] }],
      },
    });
    const page = await context.newPage();
    await openOwnerGame(page, "Play against the AI", "Easy");
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await expect(questionOf(page)).toContainText("bid a Contingency card in secret");
    // The highest bid places second, so SAE's placings show in the notes at LIO's first one (a tie bids again).
    for (let n = 0; n < 20 && BID.test((await questionOf(page).textContent()) ?? ""); n++) {
      const asked = await questionIdOf(page); // NOSONAR: awaits in a loop, one bid after another
      await decisionButtons(page).last().click(); // NOSONAR
      await answeredOrRefused(page, asked); // NOSONAR
    }
    await expect(questionOf(page)).toContainText(/place 1 influence/);
    await expect(page.locator(".move-notes")).toContainText("move:");
    const area = page.getByTestId("map-area");
    const syria = (await area.locator('.dm-marker[data-country="syria"]').boundingBox())!;
    await page.mouse.move(syria.x + syria.width / 2, syria.y + syria.height / 2);
    for (let step = 1; step <= 12; step++) {
      await page.mouse.wheel(0, -300); // NOSONAR: await in a loop, one wheel step after another
      // The view glides: wait until it has stopped before reading what is covered.
      await expect
        .poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange))
        .toBe("");
      // The plaques are put aside a moment after the view settles, so the check polls for it.
      await expect.poll(() => covered(page), { message: `after wheel step ${step}` }).toEqual([]); // NOSONAR: every step
    }
    expect((await mapForm(page)).whole).toBe(false);
    // Putting plaques aside is for the few under the edges: the others, Syria under the wheel among them, still show.
    const shownCount = await area.locator(".dm-marker:not([data-covered]) .dm-plaque:visible").count();
    expect(shownCount).toBeGreaterThanOrEqual(3);
    await context.close();
  });
}
