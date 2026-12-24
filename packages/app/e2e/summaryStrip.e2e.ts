// The rival's move summary on a phone held sideways (844x390), at the game's first question, after SAE's opening: it
// stands in the empty strip at the map's left, under the map tools (lastingChips.css), so it takes no height from the map
// and Europe still shows its plaques; a long one scrolls inside itself to its last word (lastingNotes.e2e.ts closes it
// and plays the move again); in the List view it stands above the list; beside a yes/no's card it shares the chips' row, and without chips it takes no height,
// so the map tools stay clear of the card.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { startOnWholeMap } from "./deepZoom.ts";
import { mapForm, nextFrames, tapRegion } from "./mapTaps.ts";
import { box, coveredOnMap, shoot } from "./measure.ts";
import type { NotesPage } from "./notes/notes.tsx";

test.use({ viewport: { width: 844, height: 390 } });

const LONG =
  "SAE played Asian Financial Crisis for its event: South Korea +2, North Korea +1, Taiwan +2, India +1, Pakistan +1, " +
  "Afghanistan +1. The Tech Race moved one step towards SAE. Escalation rose by one. Kazakhstan last.";

const notes = (page: Page): Locator => page.locator(".move-notes");

/** The game at its first question, on the whole map, with the summary of SAE's opening up. */
async function opened(page: Page): Promise<Locator> {
  const area = await startOnWholeMap(page);
  await expect(page.getByTestId("move-summary")).toBeVisible();
  await nextFrames(page);
  return area;
}

/** Makes the summary as long as the longest moves' are. */
async function lengthen(page: Page): Promise<void> {
  await page.getByTestId("move-summary").evaluate((el, text) => {
    el.textContent = text;
  }, LONG);
  await nextFrames(page);
}

test("the summary takes no height from the map and covers nothing on it", async ({ page }, testInfo) => {
  await opened(page);
  const shown = await box(page.locator(".dm-view"));
  await expect.poll(() => coveredOnMap(page)).toEqual([]);
  await shoot(page, testInfo, "strip", "whole");
  await notes(page).evaluate((el) => {
    (el as HTMLElement).style.display = "none";
  });
  await nextFrames(page);
  expect(await box(page.locator(".dm-view"))).toEqual(shown);
});

test("a long summary keeps to its strip and scrolls to its last word", async ({ page }, testInfo) => {
  await opened(page);
  await lengthen(page);
  const strip = await box(notes(page));
  expect(strip.right).toBeLessThanOrEqual((await box(page.locator(".dm-view"))).left + 1);
  expect(strip.top).toBeGreaterThanOrEqual((await box(page.locator(".dm-tools"))).bottom - 1);
  expect(strip.bottom).toBeLessThanOrEqual((await box(page.locator(".game-bottom"))).top + 1);
  await shoot(page, testInfo, "strip", "long");
  const scrolls = await notes(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return { inside: el.scrollHeight > el.clientHeight, sideways: el.scrollWidth > el.clientWidth };
  });
  expect(scrolls).toEqual({ inside: true, sideways: false });
  const last = await page.getByTestId("move-summary").evaluate((el) => {
    const text = el.firstChild!;
    const range = document.createRange();
    range.setStart(text, text.textContent!.length - 5);
    range.setEnd(text, text.textContent!.length);
    return range.getBoundingClientRect().bottom;
  });
  expect(last).toBeLessThanOrEqual(strip.bottom + 1);
});

test("Europe zoomed in shows plaques with the summary up", async ({ page }, testInfo) => {
  await opened(page);
  await tapRegion(page, "Europe");
  await expect.poll(() => mapForm(page)).toEqual({ form: "plaque", whole: false });
  await expect(page.getByTestId("move-summary")).toBeVisible();
  await shoot(page, testInfo, "strip", "europe");
});

test("in the List view the summary stands above the list, over none of its rows", async ({ page }) => {
  const area = await opened(page);
  await area.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator('.dm[data-mode="list"]')).toBeVisible();
  const line = await box(notes(page));
  expect(line.height).toBeGreaterThanOrEqual(44);
  expect(line.bottom).toBeLessThanOrEqual((await box(page.locator(".game-map"))).top + 1);
});

test("with no chips up, a yes/no's card does not make the summary push the map tools down", async ({ page }) => {
  await opened(page);
  await lengthen(page);
  const tools = await box(page.locator(".dm-tools"));
  // A stand-in for the card, with the game's own classes.
  await page.evaluate(() => {
    document
      .querySelector(".game-banner")!
      .insertAdjacentHTML("beforeend", '<section class="decision-card" data-size="big"><p>Yes or no?</p></section>');
  });
  await nextFrames(page);
  expect(await box(page.locator(".dm-tools"))).toEqual(tools);
});

test("beside the chips, a yes/no's card never lies over the summary, which is no taller than a chip", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("move.speed", "instant"));
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.aiMove());
  await expect(page.getByTestId("move-summary")).toBeVisible();
  const card = page.locator('.decision-card[data-size="big"]');
  await expect(card).toBeVisible();
  await shoot(page, testInfo, "strip", "yesno");
  await lengthen(page);
  const line = await box(notes(page));
  expect(line.bottom).toBeLessThanOrEqual((await box(card)).top + 1);
  expect(line.height).toBeLessThanOrEqual(45);
  // Its bar grows with its words, so scrolled words keep their background.
  const spills = await page.getByTestId("move-summary").evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  expect(spills).toBe(false);
});

// The folded card's tab, slim answers and the lasting chips, put on the page as stand-ins with the game's own classes:
// what is measured is where the styles put the summary beside them.
// 844x340 is a phone whose browser shows its bars: the strip is too short there with two of them up (follow-up to #1252).
const CROWDS = [["tab"], ["tab", "answers"], ["answers", "chips"], ["tab", "chips"], ["tab", "answers", "chips"]];
for (const [height, crowd] of [390, 340].flatMap((h) => CROWDS.map((c) => [h, c] as const))) {
  test(`at 844x${height} a long summary lies over none of the foot's ${crowd.join(", ")}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 844, height });
    await opened(page);
    await lengthen(page);
    await page.evaluate((parts) => {
      const add = (into: string, html: string): void =>
        document.querySelector(into)!.insertAdjacentHTML("beforeend", html);
      if (parts.includes("tab"))
        add(".game-bottom", '<div class="game-played-tab"><button class="played-tab-name">Grain deal</button></div>');
      if (parts.includes("answers"))
        add(".game-banner", '<section class="decision-card" data-size="slim"><button>Pass</button></section>');
      if (parts.includes("chips"))
        add(".lasting-dock", '<ul class="lasting-chips"><li><button class="lasting-chip">Border</button></li></ul>');
    }, crowd);
    await nextFrames(page);
    await shoot(page, testInfo, `strip-${height}`, crowd.join("-"));
    const strip = await box(notes(page));
    expect(strip.height).toBeGreaterThanOrEqual(43);
    const what = { tab: ".game-played-tab", answers: ".game-banner", chips: ".lasting-chip" };
    for (const part of [...crowd.map((c) => what[c as keyof typeof what]), ".game-bottom", ".dm-tools", ".dm-view"]) {
      const other = await box(page.locator(part).last());
      const apart =
        strip.right <= other.left + 1 ||
        strip.left >= other.right - 1 ||
        strip.bottom <= other.top + 1 ||
        strip.top >= other.bottom - 1;
      expect(apart, `clear of ${part}`).toBe(true);
    }
  });
}

test("in a wide, low window the summary stands under the tools' block at the left, over no country", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await opened(page);
  await lengthen(page);
  await expect.poll(() => coveredOnMap(page)).toEqual([]);
  await shoot(page, testInfo, "strip", "wide");
  const strip = await box(notes(page));
  expect(strip.right).toBeLessThanOrEqual((await box(page.locator(".dm-view"))).left + 1);
  expect(strip.top).toBeGreaterThanOrEqual((await box(page.locator(".dm-tools"))).bottom - 1);
  expect(strip.bottom).toBeLessThanOrEqual((await box(page.locator(".game-bottom"))).top + 1);
  // Shorter bars or a taller window put the tools in a row again, and the summary beside them.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(async () => (await box(notes(page))).left > 100).toBe(true);
  await expect.poll(() => coveredOnMap(page)).toEqual([]);
});
