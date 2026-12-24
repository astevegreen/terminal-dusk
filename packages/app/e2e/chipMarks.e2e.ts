// A hand chip's marks fit it (#1106), at 844x390 and 1280x800, on the card face test page (cards/cards.tsx): every
// card alone in the hand, so at the chip's widest (150 px on a phone held sideways), and then the marked cards with the
// longest names together as a full hand, at its narrowest. Each icon lies inside the chip, clear of the points and the
// name, and the name still starts inside the chip.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { CardsPage } from "./cards/cards.tsx";
import { openCardsPage, shoot, show } from "./cardsPage.ts";
import { stripChips } from "./answer.ts";

/** What is wrong with the chips on screen: a mark outside its chip or over the points or name, or a name pushed out. */
const problems = (page: Page): Promise<{ found: string[]; marks: number; widest: number }> =>
  page.evaluate(() => {
    const found: string[] = [];
    let marks = 0;
    let widest = 0;
    type Box = DOMRect;
    const over = (a: Box, b: Box): boolean =>
      a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    for (const chip of document.querySelectorAll<HTMLElement>(".strip-chip")) {
      const c = chip.getBoundingClientRect();
      widest = Math.max(widest, c.width);
      const label = chip.getAttribute("aria-label")!;
      const name = chip.querySelector(".strip-chip-name")!.getBoundingClientRect();
      const points = chip.querySelector(".strip-chip-points")!.getBoundingClientRect();
      const icons = [...chip.querySelectorAll("svg")].map((svg) => svg.getBoundingClientRect());
      marks += icons.length;
      for (const [i, icon] of icons.entries()) {
        const inside =
          icon.width >= 8 &&
          icon.left >= c.left &&
          icon.right <= c.right &&
          icon.top >= c.top &&
          icon.bottom <= c.bottom;
        if (!inside) found.push(`${label}: mark ${i + 1} is not inside the chip`);
        if (over(icon, name) || over(icon, points)) found.push(`${label}: mark ${i + 1} lies on the text`);
      }
      if (name.top < c.top || name.top + 8 > c.bottom) found.push(`${label}: the name is pushed out`);
    }
    return { found, marks, widest };
  });

test("every card's chip holds its marks, at its widest and in a full hand of the longest names", async ({
  page,
}, testInfo) => {
  await openCardsPage(page);
  const cards = await page.evaluate(() => (window as unknown as { cardsPage: CardsPage }).cardsPage.cards);
  const marked: { id: string; name: string; marks: number }[] = [];
  const found: string[] = [];
  let widest = 0;
  for (const { id } of cards) {
    await show(page, { hand: [id], inPlay: [], ask: null });
    const chip = await problems(page);
    found.push(...chip.found);
    widest = Math.max(widest, chip.widest);
    if (chip.marks > 0)
      marked.push({ id, marks: chip.marks, name: await stripChips(page).locator(".strip-chip-name").innerText() });
  }
  expect(found).toEqual([]);
  expect(marked.length, "cards with a mark").toBeGreaterThan(5);
  expect(Math.max(...marked.map((card) => card.marks))).toBe(2);
  if (page.viewportSize()!.width < 1000) expect(widest).toBeLessThanOrEqual(150);

  // A full hand: the cards with two marks first, then the longest names.
  const hand = marked.toSorted((a, b) => b.marks - a.marks || b.name.length - a.name.length).slice(0, 8);
  await show(page, { hand: hand.map((card) => card.id), discard: hand.map((card) => card.id) });
  await expect(stripChips(page)).toHaveCount(8);
  expect((await problems(page)).found).toEqual([]);
  await expect(stripChips(page).first()).toHaveAccessibleName(/, raises Escalation, once only$/);
  await expect(stripChips(page).first().locator("svg title")).toHaveText(["Raises Escalation", "Once only"]);
  await shoot(page, testInfo, 1106, "hand-chips");
});
