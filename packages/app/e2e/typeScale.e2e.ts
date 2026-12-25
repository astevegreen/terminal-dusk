// The type scale and the card names in a browser (#778; docs/design/screen-layout.md), at 844x390 and 1280x800 (and
// 1920x1080 with the desktop size): every changing number on the screen uses tabular figures, and a card's name wraps
// only between its words, never inside one. The stylesheets' own rules (every size from the scale) are checked by
// e2e/typeScale.test.ts. A screenshot of the screen is saved in the test's output folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { shoot } from "./measure.ts";
import { sizesFor } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";

/** The numbers that change: the strip's turn and Escalation, the score track, the counts, the piles and the points. */
const NUMBERS = [
  ".game-status",
  ".track-score",
  ".track-escalation",
  '[data-testid="strip-counts"]',
  ".strip-pile-count",
  ".strip-chip-points",
  ".dm-nums",
  ".dm-head-region span",
];

const figures = (target: Locator): Promise<string> =>
  target.first().evaluate((el) => getComputedStyle(el).fontVariantNumeric);

test("every changing number uses tabular figures: the strip's, the track's, the counts' and the map's", async ({
  page,
}, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page);
    for (const selector of NUMBERS) {
      const target = page.locator(selector);
      expect(await target.count(), selector).toBeGreaterThan(0);
      expect(await figures(target), `${selector} at ${size.width}`).toContain("tabular-nums");
    }
    await shoot(page, testInfo, "type", `screen-${size.width}`);
  }
});

/** The words of `selector`'s elements that a line break falls inside, and those that run out of their element. */
async function brokenWords(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((all) => {
    /** What is wrong with one word of a text node: split over lines, or running out of `el`. */
    const trouble = (node: Text, start: number, word: string, el: Element): string | null => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + word.length);
      const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
      // A word that is a unit of its own (.strip-chip-word) ends with "…" when it is too wide: its box stays inside.
      const unit = node.parentElement?.closest(".strip-chip-word") ?? null;
      const shown = (unit ?? range).getBoundingClientRect();
      const wide = shown.right > el.getBoundingClientRect().right + 0.5;
      if (lines.size <= 1 && !wide) return null;
      const why = wide ? ", cut off" : "";
      return `${word} (${lines.size} lines${why})`;
    };
    const bad: string[] = [];
    for (const el of all) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode() as Text | null; node !== null; node = walker.nextNode() as Text | null) {
        for (const m of (node.textContent ?? "").matchAll(/\S+/g)) {
          const found = trouble(node, m.index, m[0], el);
          if (found !== null) bad.push(found);
        }
      }
    }
    return bad;
  });
}

test("a card's name wraps only between words in the hand strip", async ({ page }, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page, 7);
    const names = page.locator(".strip-chip-name");
    expect(await brokenWords(page, ".strip-chip-name"), "the dealt hand").toEqual([]);
    // The longest words in the card list, in every chip, to make the test's hand the hardest one.
    const long = [
      "Maastricht Treaty 1992",
      "Srebrenica and Dayton 1995",
      "Big Bang Enlargement 2004",
      "Euro Cash 2002",
    ];
    // Each word in its own span, as ChipFace (handCards.tsx) draws a name.
    await names.evaluateAll((all, texts) => {
      all.forEach((el, i) => {
        const words = texts[i % texts.length]!.split(" ");
        el.innerHTML = words.map((w) => `<span class="strip-chip-word">${w}</span>`).join(" ");
      });
    }, long);
    expect(await brokenWords(page, ".strip-chip-name"), `long names at ${size.width}`).toEqual([]);
    await shoot(page, testInfo, "type", `names-${size.width}`);
  }
});
