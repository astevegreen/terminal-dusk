// The lasting chips keep to one row (#1106; the owner, 25 Dec 2026: "one row, then +N more"): with the most changes a
// real game reaches in each era, in that era's theme, on a phone at two screen densities and on two large screens, the
// row is one chip tall, cuts no name, says how many are out of it, and lies over no country, on the whole map and
// zoomed all the way in. Also in windows of other shapes, with the folded card's tab, the answers and the scoring card up,
// and beside the recap of the rival's move where that stands in the chips' row (a phone's list view). The longest names
// are in chipsLong.e2e.ts.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Beside } from "./chipsRow.ts";
import { MOST, countOf, putBeside, rowPage, rowTrouble, setInForce } from "./chipsRow.ts";
import { wheelToDeepest } from "./deepZoom.ts";
import { box, shoot } from "./measure.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES } from "./sweepSizes.ts";

const more = (page: Page) => page.getByTestId("lasting-more");
const PHONE = SWEEP_SIZES[0]!;

for (const size of SWEEP_SIZES) {
  test(`the most changes a game reaches in each era keep to one row over no country, whole map and zoomed in, at ${size.name}`, async ({
    browser,
    baseURL,
  }, testInfo) => {
    test.setTimeout(120_000);
    const page = await rowPage(browser, baseURL!, size, MOST[0]!);
    const area = page.getByTestId("map-area");
    for (const inForce of MOST) {
      const check = async (where: string): Promise<void> => {
        const message = `${inForce.era}, ${where}`;
        await expect.poll(() => rowTrouble(page, countOf(inForce)), { message }).toEqual([]);
        await shoot(page, testInfo, `row-${size.name}`, `${inForce.era}-${where}`);
      };
      await area.getByRole("button", { name: "Whole map", exact: true }).click(); // NOSONAR: one era after another
      await setInForce(page, inForce); // NOSONAR
      await expect(more(page)).toBeVisible(); // NOSONAR
      await check("whole map"); // NOSONAR
      // On a phone the row is one chip tall and the map starts under it.
      if (size.width < 1200) {
        expect((await box(page.locator(".lasting-dock"))).height).toBeLessThanOrEqual(45); // NOSONAR
        const row = await box(page.locator(".lasting-chips")); // NOSONAR
        expect(row.bottom).toBeLessThanOrEqual((await box(page.locator(".dm"))).top + 1); // NOSONAR
      }
      const view = await box(area.locator(".dm-view")); // NOSONAR
      for (const [where, x, y] of [
        ["deep in the middle", 0.5, 0.5],
        ["deep at the lower left", 0.2, 0.8],
      ] as const) {
        await area.getByRole("button", { name: "Whole map", exact: true }).click(); // NOSONAR
        await wheelToDeepest(page, area, { x: view.x + view.width * x, y: view.y + view.height * y }); // NOSONAR
        await check(where); // NOSONAR
      }
    }
    await page.context().close();
  });
}

/** The pinned log is a large screen's only. */
const BESIDE_ROW: readonly (readonly Beside[])[] = [
  ["tab"],
  ["tab", "answers"],
  ["tab", "scoring"],
  ["tab", "log"],
  ["tab", "log", "scoring"],
];

test("the row meets no country on the whole map in windows of other shapes, with a change more or less", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const most = MOST[2]!;
  for (const [width, height] of [
    [740, 360],
    [932, 430],
    [1024, 768],
    [1200, 560],
    [1200, 800],
    [1280, 600],
    [1280, 660],
    [1280, 720],
    [1366, 768],
    [1920, 1080],
  ] as const) {
    const size = { name: `${width}x${height}`, width, height, scale: 1 };
    const page = await rowPage(browser, baseURL!, size, most); // NOSONAR: one window after another
    for (const markers of [most.markers, most.markers.slice(0, 4), most.markers.slice(0, 1), []]) {
      const inForce = { ...most, markers };
      await setInForce(page, inForce); // NOSONAR
      const message = `${size.name} with ${countOf(inForce)} changes`;
      await expect.poll(() => rowTrouble(page, countOf(inForce)), { message }).toEqual([]); // NOSONAR
    }
    // Above the card in play's folded tab, and above the answers' line too, the row stands higher on a large screen:
    // short of South Africa there, and of Brazil in a low window. The scoring card and the pinned log take their part of
    // the map's width, and so of the row's.
    await setInForce(page, most); // NOSONAR
    for (const beside of BESIDE_ROW.filter((all) => width >= 1200 || !all.includes("log"))) {
      await putBeside(page, beside); // NOSONAR
      const message = `${size.name} with ${beside.join(" and ")}`;
      await expect.poll(() => rowTrouble(page, countOf(most)), { message }).toEqual([]); // NOSONAR
    }
    await page.context().close(); // NOSONAR
  }
});

test("the changes stay in the order they were made, and what gives way first is the oldest marker", async ({
  browser,
  baseURL,
}) => {
  const [inForce] = MOST;
  const page = await rowPage(browser, baseURL!, PHONE, inForce!);
  await expect(more(page)).toBeVisible();
  const row = await page
    .locator(".lasting-chips > li:not([data-out]) > .lasting-chip")
    .evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset["marker"] ?? el.dataset["card"]));
  const made = [...inForce!.modifiers, ...inForce!.triggers, ...inForce!.markers];
  expect(row).toEqual(made.filter((change) => row.includes(change)));
  for (const card of [...inForce!.modifiers, ...inForce!.triggers]) expect(row).toContain(card);
  expect(row).not.toContain(inForce!.markers[0]);
  await page.context().close();
});

test("in a phone's list view a long recap beside the chips is one line high, and the row fits what is left", async ({
  browser,
  baseURL,
}, testInfo) => {
  const page = await rowPage(browser, baseURL!, PHONE, MOST[1]!);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
  await page.getByTestId("map-area").getByRole("button", { name: "List", exact: true }).click();
  const recap = page.locator(".game > .move-notes");
  await page
    .getByTestId("move-summary")
    .evaluate((el) => el.append(...Array.from({ length: 6 }, () => el.firstElementChild!.cloneNode(true))));
  await expect.poll(async () => (await box(recap)).height).toBeLessThanOrEqual(45);
  const [line, row] = [await box(recap), await box(page.locator(".lasting-chips"))];
  expect(row.height).toBeLessThanOrEqual(45);
  expect(row.left).toBeGreaterThanOrEqual(line.right);
  expect(Math.abs(row.top - line.top)).toBeLessThanOrEqual(1);
  expect(row.right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(more(page)).toBeVisible();
  // The rest of the recap can be scrolled to.
  expect(await recap.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await shoot(page, testInfo, "row-list-view", "recap");
  await page.context().close();
});
