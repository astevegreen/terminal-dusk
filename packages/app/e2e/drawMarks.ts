// Reading the marks on the glowing countries for the Playwright tests (not a test file): the draw an intervention needs,
// and whether each mark is drawn, whole, inside its country's box.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { countryButtons } from "./answer.ts";
import { mapForm, tapMiddle } from "./mapTaps.ts";

/** Each glowing country's mark: what it says, whether it is drawn, and whether it is whole inside its box. */
const marksOf = (page: Page) =>
  page.locator('.dm-marker[data-pick="glow"]').evaluateAll((markers) =>
    markers.map((marker) => {
      const around = marker.querySelector(".dm-plaque")!.getBoundingClientRect();
      const [boxed, below] = [marker.querySelector(".dm-plaque .dm-mark")!, marker.querySelector(":scope > .dm-mark")!];
      const plaque = around.width > 0;
      const box = (plaque ? boxed : below).getBoundingClientRect();
      const whole = !plaque || (box.left >= around.left && box.right <= around.right && box.bottom <= around.bottom);
      return { says: boxed.textContent, drawn: box.width > 0, whole };
    }),
  );

/** Every glowing country names the draw an intervention there needs, whole, inside its box (owner, 24 Dec 2026); a
 *  phone's whole map, whose badges only zoom in when tapped, draws none until a region is open. */
async function expectMarksWhole(page: Page): Promise<void> {
  const { form, whole: wholeMap } = await mapForm(page);
  const drawn = form === "plaque" || !wholeMap;
  const marks = await marksOf(page);
  expect(marks.length).toBeGreaterThan(0);
  for (const mark of marks) {
    expect(mark.says).toMatch(/^([1-9]\+|no)!?$/);
    expect(mark, mark.says).toMatchObject({ drawn, whole: true });
  }
  // The widest mark, the crisis warning's, fits as well: this game may not reach Escalation 5 to show one.
  const undo = await page.locator('.dm-marker[data-pick="glow"] .dm-mark').evaluateAll((all) =>
    all.map((mark) => {
      const was = mark.textContent;
      mark.textContent = "4+!";
      mark.setAttribute("data-crisis", "true");
      return was;
    }),
  );
  const widest = await marksOf(page);
  await page.locator('.dm-marker[data-pick="glow"] .dm-mark').evaluateAll((all, texts) => {
    for (const [at, mark] of all.entries()) {
      mark.textContent = texts[at] ?? "";
      if (!mark.textContent.endsWith("!")) mark.removeAttribute("data-crisis");
    }
  }, undo);
  for (const mark of widest) expect(mark).toEqual({ says: "4+!", drawn, whole: true });
}

/** The marks of the view shown; then, on a phone's whole map, those of the first glowing country's region, opened. */
export async function expectDrawsMarked(page: Page): Promise<void> {
  await expectMarksWhole(page);
  const { form, whole } = await mapForm(page);
  if (form !== "badge" || !whole) return;
  await tapMiddle(page, countryButtons(page).first());
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  await expectMarksWhole(page);
}
