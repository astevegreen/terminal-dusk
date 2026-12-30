// Every box of a country plaque's number row stays on the plaque (#1106), and its figures in the box: both sides' influence, the stability and,
// while a country is being picked, the mark of what it takes ("×2", "4+", "4+!", "no"). Read on every country's plaque
// with every kind of mark, in the three eras' themes, on the whole map and zoomed all the way in, at 844x390 (screen
// density 2 and 3), 1280x800 and 2560x1440. On the test page with the real game view (e2e/notes/), with the frame set
// by the test, so no card or seed decides which countries are read.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { wheelToDeepest } from "./deepZoom.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";

const THEMES = ["terminal", "newsDesk", "dashboard"];

/** What a mark can say (host choiceNotes.ts); one ending in "!" would cause a crisis and is drawn in red. */
const MARKS = ["×2", "1+", "4+", "6+", "no", "4+!", "6+!", "no!"];

/**
 * LIO's and SAE's influence as written in the boxes: single figures (the digits are all one width), one side in double
 * figures, and both: nothing caps influence.
 */
const UNMARKED: [string, string][] = [
  ["8", "8"],
  ["10", "8"],
  ["10", "10"],
];
const MARKED: [string, string][] = [
  ["8", "8"],
  ["10", "8"],
  ["8", "10"],
  ["10", "10"],
];

/** What to write into every plaque's number row: both sides' influence and the mark, "" for a row with none. */
type Written = { lio: string; sae: string; says: string };

const writtenRows = (rows: [string, string][], marks: string[]): Written[] =>
  rows.flatMap(([lio, sae]) => (marks.length === 0 ? [""] : marks).map((says) => ({ lio, sae, says })));

/**
 * Writes each of `rows` into every plaque's number row and returns the boxes that reach past their plaque, as
 * "country: what was written: which box, how far". A plaque that is not drawn, or a mark that is missing, is returned
 * too: it would otherwise pass for want of anything to read.
 */
const pastThePlaque = (page: Page, rows: Written[]): Promise<string[]> =>
  page.evaluate((rows) => {
    const write = (plaque: Element, { lio, sae, says }: Written): void => {
      plaque.querySelector(".dm-lio")!.textContent = lio;
      plaque.querySelector(".dm-sae")!.textContent = sae;
      const mark = plaque.querySelector<HTMLElement>(".dm-mark");
      if (mark === null) return;
      mark.textContent = says;
      if (says.endsWith("!")) mark.dataset["crisis"] = "true";
      else delete mark.dataset["crisis"];
    };
    const wrongIn = (plaque: Element, says: string): string[] => {
      const around = plaque.getBoundingClientRect();
      if (around.width === 0) return ["no plaque drawn"];
      if (says !== "" && plaque.querySelector(".dm-mark") === null) return ["no mark drawn"];
      return [...plaque.querySelectorAll(".dm-nums > *")].flatMap((box) => {
        const r = box.getBoundingClientRect();
        const past = Math.max(around.left - r.left, r.right - around.right, r.bottom - around.bottom);
        // What is written in the box must not run out of it either, under the box beside it.
        const words = document.createRange();
        words.selectNodeContents(box);
        const w = words.getBoundingClientRect();
        const spilt = Math.max(r.left - w.left, w.right - r.right) / (around.width / 60);
        return [
          ...(past > 0.1 ? [`${box.className} ${past.toFixed(1)} px`] : []),
          ...(spilt > 0.5 ? [`${box.className} runs out of its box`] : []),
        ];
      });
    };
    const markers = [...document.querySelectorAll<HTMLElement>(".dm-marker")];
    return rows.flatMap((row) => {
      // Every plaque is written before any is read, so the browser lays the map out once for each row.
      for (const marker of markers) write(marker.querySelector(".dm-plaque")!, row);
      return markers.flatMap((marker) => {
        const wrong = wrongIn(marker.querySelector(".dm-plaque")!, row.says);
        return wrong.length === 0
          ? []
          : [`${marker.dataset["country"]}: ${row.lio} ${row.sae} ${row.says}: ${wrong.join(", ")}`];
      });
    });
  }, rows);

/** The first few of what is wrong and how many there are, so a failure says it once and not 4,000 times. */
const summary = (found: string[]): string[] =>
  found.length <= 3 ? found : [...found.slice(0, 3), `and ${found.length - 3} more`];

/** The boxes past their plaque in each theme. */
async function inEveryTheme(page: Page, rows: [string, string][], marks: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const theme of THEMES) {
    await page.evaluate((name) => document.querySelector("[data-theme]")!.setAttribute("data-theme", name), theme);
    await page.evaluate(() => document.fonts.ready); // NOSONAR: one theme after another
    const past = await pastThePlaque(page, writtenRows(rows, marks)); // NOSONAR
    found.push(...summary(past).map((line) => `${theme}: ${line}`));
  }
  return found;
}

/** Draws plaques on the view shown, as a zoomed view does; a phone's whole map shows badges, which have no row. */
const showPlaques = (page: Page): Promise<void> =>
  page.evaluate(() => {
    document.querySelector<HTMLElement>(".dm-world")!.dataset["form"] = "plaque";
  });

/** Reads the plaques on the whole map, then zoomed all the way in, where they are drawn larger. */
async function expectRowsOnPlaques(page: Page, rows: [string, string][], marks: string[]): Promise<void> {
  const area = page.getByTestId("map-area");
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await showPlaques(page);
  expect(await inEveryTheme(page, rows, marks), "whole map").toEqual([]);
  const view = (await area.locator(".dm-view").boundingBox())!;
  await wheelToDeepest(page, area, { x: view.x + view.width * 0.5, y: view.y + view.height * 0.5 });
  await showPlaques(page);
  expect(await inEveryTheme(page, rows, marks), "all the way in").toEqual([]);
}

for (const size of SWEEP_SIZES) {
  test(`every country's numbers and mark stay on its plaque, at ${size.name}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const page = await sizedPage(browser, baseURL!, size);
    await page.goto("/e2e/notes/index.html");
    await expect(page.getByTestId("map-area")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectRowsOnPlaques(page, UNMARKED, []);
    await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.setPicking());
    await expect(page.locator(".dm-plaque .dm-mark")).toHaveCount(await page.locator(".dm-marker").count());
    await expectRowsOnPlaques(page, MARKED, MARKS);
    await page.context().close();
  });
}
