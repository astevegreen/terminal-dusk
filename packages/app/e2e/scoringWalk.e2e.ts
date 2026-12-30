// An era's scoring (#777; docs/design/screen-layout.md), at 844x390 and 1280x800: a card at the right (300 px wide, 380
// on a large screen) walks through the six regions while the map zooms to each, with no country of the region under the
// card or the Map tools; at 1280x800 with the log pinned the card sits beside the log; its buttons are 44 px; the total
// panel after the last region fits with nothing to scroll; Continue closes it. A screenshot of each state is saved in the
// test's output folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { mapForm, tapRegion } from "./mapTaps.ts";
import { box, shoot } from "./measure.ts";
import { logButton } from "./menu.ts";
import type { ScoringPage } from "./scoring/scoring.tsx";

async function openScoringPage(page: Page): Promise<void> {
  await page.goto("/e2e/scoring/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
const score = (page: Page, over = false): Promise<void> =>
  page.evaluate((o) => (window as unknown as { scoringPage: ScoringPage }).scoringPage.score(o), over);
const card = (page: Page): Locator => page.getByTestId("scoring-card");
const total = (page: Page): Locator => page.getByTestId("scoring-total");
const large = (page: Page): boolean => page.viewportSize()!.width >= 1200;

/** The countries of the region the card names that are under the card, under the Map tools or off the map's room. */
function shownRegion(page: Page): Promise<{ drawn: number; bad: string[] }> {
  return page.evaluate(() => {
    const name = document.querySelector(".scoring-name")!.firstChild!.textContent!;
    const rect = (el: Element): DOMRect => el.getBoundingClientRect();
    const covers = document.querySelectorAll(".game-scoring, .dm-tools, .dm-header, .dm-step");
    const area = rect(document.querySelector(".dm-view")!);
    const drawn: { id: string; r: DOMRect }[] = [];
    for (const marker of document.querySelectorAll<HTMLElement>(".dm-marker")) {
      if (!marker.querySelector(".dm-sr")!.textContent!.includes(`: ${name}, LIO `)) continue;
      for (const form of marker.querySelectorAll(".dm-plaque, .dm-badge")) {
        if (rect(form).width > 0) drawn.push({ id: marker.dataset["country"]!, r: rect(form) });
      }
    }
    const under = (r: DOMRect): boolean =>
      [...covers].some((c) => {
        const p = rect(c);
        return r.left < p.right && p.left < r.right && r.top < p.bottom && p.top < r.bottom;
      });
    const outside = (r: DOMRect): boolean => r.left < area.left || r.right > area.right || r.bottom > area.bottom;
    return { drawn: drawn.length, bad: drawn.filter(({ r }) => under(r) || outside(r)).map(({ id }) => id) };
  });
}

test("the card is 300 px wide (380 on a large screen), and each region it walks to fits beside it, clear of the Map tools", async ({
  page,
}, testInfo) => {
  await openScoringPage(page);
  await score(page);
  await expect(card(page)).toBeVisible();
  expect((await box(card(page))).width).toBeCloseTo(large(page) ? 380 : 300, 0);
  const names: string[] = [];
  for (let i = 0; i < 6; i++) {
    await expect(card(page).getByText(`Region ${i + 1} of 6`)).toBeVisible();
    // The map settles on the region by a transform; give it the frames it needs.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 250)));
    names.push((await page.locator(".scoring-name").textContent())!);
    const shown = await shownRegion(page);
    expect(shown.drawn, names.at(-1)).toBeGreaterThan(0);
    expect(shown.bad, `${names.at(-1)}: countries under the card, the tools or the header`).toEqual([]);
    if (i === 0) await shoot(page, testInfo, "777", "first-region");
    await card(page)
      .getByRole("button", { name: i === 5 ? "Show the total" : "Next region" })
      .click();
  }
  expect(new Set(names).size).toBe(6);
});

// The regions' texts run to different lengths, so the card's words take more or fewer lines; the button that moves on
// must not move under the pointer with them.
test("Next region stays in one place from region to region, however long the card's words are", async ({ page }) => {
  await openScoringPage(page);
  await score(page);
  await expect(card(page)).toBeVisible();
  for (const theme of ["terminal", "newsDesk", "dashboard"]) {
    await page.evaluate((name) => {
      for (const part of document.querySelectorAll<HTMLElement>("[data-theme]")) part.dataset["theme"] = name;
    }, theme);
    const next = card(page).getByRole("button", { name: "Next region" });
    const long = await box(next);
    // A region whose words are as short as they get: nobody there, no line on what it is worth, no move.
    await card(page).evaluate((el) => {
      for (const part of el.querySelectorAll<HTMLElement>(".scoring-worth")) part.style.display = "none";
      for (const part of el.querySelectorAll<HTMLElement>(".scoring-holds, .scoring-move")) part.style.display = "none";
    });
    const short = await box(next);
    expect([short.left, short.top], theme).toEqual([long.left, long.top]);
    await card(page).evaluate((el) => {
      for (const part of el.querySelectorAll<HTMLElement>("[style]")) part.style.display = "";
    });
  }
  // And as the walk really goes, on a page whose words nothing has changed.
  await openScoringPage(page);
  await score(page);
  const tops = new Set<number>();
  for (let i = 0; i < 6; i++) {
    await expect(card(page).getByText(`Region ${i + 1} of 6`)).toBeVisible();
    const button = card(page).getByRole("button", { name: i === 5 ? "Show the total" : "Next region" });
    tops.add(Math.round((await box(button)).top));
    if (i < 5) await button.click();
  }
  expect([...tops]).toHaveLength(1);
});

// #889: the region header steps aside during the walk (#785), so each region's swing shows on its card, after the sentence
// that says the move, and on the score track's label. The test page's regions swing 5, 3 and 1 to SAE, then 1, 3 and 5 to
// LIO. The card still needs no scroll with it, and the track's label does not move the strip.
test("each region's swing shows on its card and on the score track, and the card still fits", async ({ page }) => {
  await openScoringPage(page);
  const stripWidth = await box(page.locator(".game-top")).then((b) => b.width);
  await score(page);
  await expect(card(page)).toBeVisible();
  const swings = ["+5 SAE", "+3 SAE", "+1 SAE", "+1 LIO", "+3 LIO", "+5 LIO"];
  for (const [i, swing] of swings.entries()) {
    await expect(card(page).getByText(`Region ${i + 1} of 6`)).toBeVisible();
    await expect(card(page).getByTestId("scoring-swing")).toHaveText(swing);
    await expect(card(page).locator(".scoring-move")).toContainText("The score track moves from");
    await expect(page.locator(".track-swing")).toHaveText(swing);
    expect(await card(page).evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    expect((await box(page.locator(".game-top"))).width).toBeCloseTo(stripWidth, 0);
    if (i < swings.length - 1) await card(page).getByRole("button", { name: "Next region" }).click();
  }
  await card(page).getByRole("button", { name: "Show the total" }).click();
  await expect(page.getByTestId("scoring-swing")).toHaveCount(0);
  await expect(page.locator(".track-swing")).toHaveCount(0);
});

test("the card's buttons are at least 44 px, and the card needs no scroll", async ({ page }) => {
  await openScoringPage(page);
  await score(page);
  await expect(card(page)).toBeVisible();
  const sizes = await card(page)
    .locator("button")
    .evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON()));
  expect(sizes).toHaveLength(2);
  for (const s of sizes) {
    expect(s.width).toBeGreaterThanOrEqual(44);
    expect(s.height).toBeGreaterThanOrEqual(44);
  }
  const fits = await card(page).evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
  expect(fits).toBe(true);
  await expect(card(page)).toContainText(", +1 for each one held");
  const room = await box(page.getByTestId("map-area"));
  const own = await box(card(page));
  expect(own.top).toBeGreaterThanOrEqual(room.top - 0.5);
  expect(own.bottom).toBeLessThanOrEqual(room.bottom + 0.5);
});

// The longest words a region's card can hold, in each era's lettering: Era 1's is the widest, and its buttons once stood
// past the foot of a phone's screen (27 Dec 2026).
test("the card's buttons stay on the screen with the longest words, in every era's theme", async ({ page }) => {
  await openScoringPage(page);
  await score(page);
  await expect(card(page)).toBeVisible();
  for (const rival of ["controls no country", "present, 1 of 11 countries, 0 of 3 battlegrounds"]) {
    await page.evaluate((other) => {
      const own = document.querySelector('[data-testid="scoring-card"]')!;
      const put = (selector: string, words: string): void => {
        own.querySelector(selector)!.textContent = words;
      };
      put(".scoring-name", "Eastern Europe and Central Asia");
      const closed = document.createElement("span");
      closed.className = "scoring-closed";
      closed.textContent = "closed";
      own.querySelector(".scoring-name")!.append(closed);
      put(".scoring-worth", "Worth: present 1, ahead 3, every battleground 6, +1 for each one held");
      put('[data-side="lio"] .scoring-holds', "holds every battleground, 10 of 11 countries, 3 of 3 battlegrounds");
      put('[data-side="sae"] .scoring-holds', other);
      put('[data-side="lio"] .scoring-points', "10 points");
      const capped = document.createElement("strong");
      capped.className = "scoring-capped";
      capped.textContent = "capped at 10";
      const move = own.querySelector(".scoring-move")!;
      move.firstChild!.textContent = "The score track moves from LIO +10 to SAE +10.";
      if (move.querySelector(".scoring-capped") === null) move.append(capped);
    }, rival);
    for (const theme of ["terminal", "newsDesk", "dashboard"]) {
      const where = `${theme}: ${rival}`;
      const fit = await card(page).evaluate((el, name) => {
        for (const part of document.querySelectorAll<HTMLElement>("[data-theme]")) part.dataset["theme"] = name;
        const last = el.querySelector(".scoring-buttons")!.getBoundingClientRect().bottom;
        return {
          over: Math.round(last - el.getBoundingClientRect().bottom),
          scroll: el.scrollHeight - el.clientHeight,
        };
      }, theme);
      expect(fit.over, where).toBeLessThanOrEqual(0);
      expect(fit.scroll, where).toBeLessThanOrEqual(1);
      if (theme === "terminal") await shoot(page, test.info(), "27dec", `longest-${rival.slice(0, 7)}`);
    }
  }
});

// The browser's own grey buttons stood out on the card and the total panel (27 Dec 2026 playtest, pictures S13).
test("the card's and the total's buttons wear the era's button, like the map tools", async ({ page }) => {
  await openScoringPage(page);
  await score(page);
  const look = (button: Locator): Promise<string[]> =>
    button.evaluate((el) => {
      const probe = document.createElement("i");
      probe.style.cssText = "background: var(--game-button-bg); color: var(--game-fg)";
      el.parentElement!.append(probe);
      const [own, era] = [getComputedStyle(el), getComputedStyle(probe)];
      const seen = [own.backgroundColor, own.color, era.backgroundColor, era.color];
      probe.remove();
      return seen;
    });
  for (const name of ["Next region", "Skip to the end"]) {
    const [bg, fg, eraBg, eraFg] = await look(card(page).getByRole("button", { name }));
    expect([bg, fg], name).toEqual([eraBg, eraFg]);
  }
  await card(page).getByRole("button", { name: "Skip to the end" }).click();
  const [bg, fg, eraBg, eraFg] = await look(total(page).getByRole("button", { name: "Continue" }));
  expect([bg, fg]).toEqual([eraBg, eraFg]);
});

test("with the log pinned at the side, the card sits beside the log, not under it", async ({ page }, testInfo) => {
  // Only a large screen can pin the log, so the phone project checks it at the desktop size too.
  await page.setViewportSize({ width: 1280, height: 800 });
  await openScoringPage(page);
  await logButton(page).click();
  await page.locator(".game-drawer-pin").click();
  await score(page);
  await expect(card(page)).toBeVisible();
  const log = await box(page.getByRole("dialog", { name: "Game log" }));
  const own = await box(card(page));
  expect(own.right).toBeLessThanOrEqual(log.left + 0.5);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 250)));
  const shown = await shownRegion(page);
  expect(shown.bad).toEqual([]);
  await shoot(page, testInfo, "777", "beside-the-log");
});

// The card names the region it scores, so the region header steps aside while it shows: at 1280 the header (606 px,
// one width in every era since #785) has no room beside the Map tools and the card, and its arrows and its own
// "Next region" would fight the card's. Decision (architect) on #785.
test("while the card walks the regions, the region header is hidden and the card's Next region is the only one (#785)", async ({
  page,
}, testInfo) => {
  for (const pinned of [false, true]) {
    if (pinned) await page.setViewportSize({ width: 1280, height: 800 });
    await openScoringPage(page);
    if (pinned) {
      await logButton(page).click();
      await page.locator(".game-drawer-pin").click();
    }
    await score(page);
    await expect(card(page)).toBeVisible();
    const where = pinned ? "with the log pinned" : "";
    // Zoomed in, where the header would otherwise show.
    await expect.poll(async () => (await mapForm(page)).whole, where).toBe(false);
    await page.evaluate(() => new Promise((done) => setTimeout(done, 250)));
    await expect(page.locator(".dm-header"), where).toBeHidden();
    await expect(page.getByRole("button", { name: "Next region", exact: true }), where).toHaveCount(1);
    await expect(card(page).getByRole("button", { name: "Next region", exact: true }), where).toBeVisible();
    await shoot(page, testInfo, "785", pinned ? "no-header-beside-the-log" : "no-header-while-scoring");
    // Once the walk is over, zooming in shows the header again.
    await card(page).getByRole("button", { name: "Skip to the end" }).click();
    await total(page).getByRole("button", { name: "Continue" }).click();
    await expect(total(page)).toBeHidden();
    await expect.poll(async () => (await mapForm(page)).whole, where).toBe(true);
    await tapRegion(page, "Europe");
    await expect(page.locator(".dm-header"), where).toBeVisible();
  }
});

test("after the last region the total panel shows every region and the track, with no scroll, and Continue closes it", async ({
  page,
}, testInfo) => {
  await openScoringPage(page);
  await score(page);
  await card(page).getByRole("button", { name: "Skip to the end" }).click();
  await expect(card(page)).toBeHidden();
  await expect(total(page)).toBeVisible();
  await expect(total(page).locator("tbody tr")).toHaveCount(6);
  await expect(total(page)).toContainText("The score track moved from");
  const viewport = page.viewportSize()!;
  const own = await box(total(page));
  expect(own.top).toBeGreaterThanOrEqual(0);
  expect(own.bottom).toBeLessThanOrEqual(viewport.height);
  expect(own.width).toBeLessThanOrEqual(520.5);
  expect(await total(page).evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  const button = total(page).getByRole("button", { name: "Continue" });
  const size = await box(button);
  expect(size.height).toBeGreaterThanOrEqual(44);
  await shoot(page, testInfo, "777", "total");
  await button.click();
  await expect(total(page)).toBeHidden();
});

test("Escape skips to the total and then closes it, and the walk ends before a game over", async ({ page }) => {
  await openScoringPage(page);
  await score(page, true);
  await expect(card(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(total(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(total(page)).toBeHidden();
});

test("the keyboard starts on the button that moves on, and Enter and Space press it", async ({ page }) => {
  await openScoringPage(page);
  await score(page);
  const next = card(page).getByRole("button", { name: "Next region" });
  await expect(next).toBeFocused();
  await expect(card(page).getByText(/^Region 1 of /)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(card(page).getByText(/^Region 2 of /)).toBeVisible();
  await expect(next).toBeFocused();
  await page.keyboard.press("Space");
  await expect(card(page).getByText(/^Region 3 of /)).toBeVisible();
  await card(page).getByRole("button", { name: "Skip to the end" }).click();
  const done = total(page).getByRole("button", { name: "Continue" });
  await expect(done).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(total(page)).toBeHidden();
});
