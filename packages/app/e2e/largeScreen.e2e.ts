// Large screens (L10, #490; docs/design/screen-layout.md): 1200 px wide and up get the same layout with more room.
// Run at 844x390, 1280x800 and 1920x1080 (sizes.ts). On a large screen the log drawer can be pinned open at the side,
// where it stays and leaves the middle of the map in sight, with "Whole map" fitting every country beside it; the
// hand strip shows bigger cards with their full names; and the text is larger. A phone held sideways has no Pin.
// Screenshots of the pinned log are saved in the test's output folder and attached.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { nextDecision, playFromStrip, questionOf, stripChips } from "./answer.ts";
import { box, coveredOnMap, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { logButton, openDetails, tapNothing } from "./menu.ts";
import { isLarge, sizesFor, uiScale } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";

const CARDS = fileURLToPath(new URL("../../content/cards", import.meta.url));
const drawerOf = (page: Page): Locator => page.getByRole("dialog", { name: "Game log", includeHidden: true });
const pinOf = (page: Page): Locator => drawerOf(page).locator(".game-drawer-pin");

/** Whether a tap at the middle of the map area lands on the map itself, not on anything over it. */
const middleOfMapShown = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const area = document.querySelector('[data-testid="map-area"]')!.getBoundingClientRect();
    const hit = document.elementFromPoint(area.left + area.width / 2, area.top + area.height / 2);
    return hit !== null && document.querySelector(".dm-view")!.contains(hit);
  });

test("on a large screen the log can be pinned open at the side, leaving the middle of the map in sight", async ({
  page,
}, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    const map = await startSixRegionGame(page);
    const drawer = drawerOf(page);
    await logButton(page).click();
    await expect(drawer).toBeVisible();
    if (!isLarge(size)) {
      // A phone held sideways has no room to pin it: no Pin.
      await expect(pinOf(page)).toBeHidden();
      continue;
    }
    await expect(pinOf(page)).toHaveText("Pin");
    await expect(pinOf(page)).toHaveAttribute("aria-pressed", "false");
    await pinOf(page).click();
    await expect(pinOf(page)).toHaveText("Unpin");
    await expect(pinOf(page)).toHaveAttribute("aria-pressed", "true");
    await expect(logButton(page)).toHaveAttribute("aria-expanded", "true");

    // Pinned, it is narrower (at most about a quarter of the width, on the right), and the map fits itself beside
    // it: its middle is in sight, and at "Whole map" no country or region name is under the log.
    await expect.poll(async () => Math.round((await box(drawer)).right)).toBe(size.width);
    const pinned = await box(drawer);
    expect(pinned.width).toBeLessThanOrEqual(size.width * 0.27);
    expect(pinned.left).toBeGreaterThan(size.width / 2);
    await map.getByRole("button", { name: "Whole map" }).click();
    expect((await box(map.locator(".dm-view"))).right).toBeLessThanOrEqual(pinned.left + 0.5);
    await expect.poll(() => coveredOnMap(page)).toEqual([]);
    expect(await middleOfMapShown(page)).toBe(true);
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    await shoot(page, testInfo, "l10", "log-pinned");

    // It stays: a tap elsewhere, Escape and a new decision leave it open.
    await tapNothing(page);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeVisible();
    await playFromStrip(page);
    // The game is random: the rival's lead card may show a hand first, which holds the decision until it is closed.
    await nextDecision(page);
    await expect(questionOf(page)).toBeVisible();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByTestId("log").locator("li")).not.toHaveCount(0);

    // Details opens over it and closes again; the pinned log is still there.
    await openDetails(page);
    // The panel scrolls, and the game's random cards decide how long it is (details.e2e.ts checks every box).
    await page.getByTestId("contingency").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("contingency")).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("contingency")).toBeHidden();
    await expect(drawer).toBeVisible();

    // Unpinned, it is the ordinary drawer again, about half the width, which a tap outside closes.
    await pinOf(page).click();
    await expect(pinOf(page)).toHaveText("Pin");
    await expect(drawer).toBeVisible();
    await expect.poll(async () => (await box(drawer)).width).toBeGreaterThan(size.width * 0.4);
    await tapNothing(page);
    await expect(drawer).toBeHidden();

    // Pinned again, Close unpins and closes it, and the map has the whole width back.
    await logButton(page).click();
    await pinOf(page).click();
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect.poll(async () => Math.round((await box(map.locator(".dm-view"))).right)).toBe(size.width);
  }
});

test("on a large screen the strip shows bigger cards with their full names, and the text is larger", async ({
  page,
}, testInfo) => {
  for (const size of sizesFor(page)) {
    await page.setViewportSize(size);
    await startSixRegionGame(page);
    const font = await page.locator(".game").evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    const strip = await box(page.getByTestId("hand"));
    const chips = stripChips(page);
    // How many chips show whole without scrolling the strip, for the record: every one of them (#774).
    const whole = await page.getByTestId("hand").evaluate((hand) => {
      const cards = hand.querySelector(".strip-cards")!.getBoundingClientRect();
      return [...hand.querySelectorAll(".strip-chip")].filter((chip) => {
        const r = chip.getBoundingClientRect();
        return r.left >= cards.left - 0.5 && r.right <= cards.right + 0.5;
      }).length;
    });
    testInfo.annotations.push({ type: "chips shown whole", description: `${size.width}x${size.height}: ${whole}` });
    if (!isLarge(size)) {
      // A phone held sideways keeps its slim strip and small text.
      expect(font).toBe(13);
      expect(strip.height).toBeLessThanOrEqual(52);
      continue;
    }
    // Larger text, growing with the screen (#879): 16 px at 1280x800, times the screen's scale above it.
    expect(font).toBeCloseTo(16 * uiScale(size), 1);
    // The strip grows to the layout's 104 px (#774), times the scale; each chip is bigger, and shows its card's whole
    // name, cut short nowhere.
    expect(strip.height).toBeLessThanOrEqual(104 * uiScale(size) + 0.5);
    expect(whole).toBe(await chips.count());
    // The words under the Discard and Removed buttons' icons have room: each is at least 2 px (times the scale) from
    // both of its button's edges, and the two words are apart.
    const words = await page.getByTestId("hand").evaluate((hand) =>
      [...hand.querySelectorAll(".strip-pile")].map((pile) => {
        const b = pile.getBoundingClientRect();
        const w = pile.querySelector(".strip-pile-word")!.getBoundingClientRect();
        return { left: w.left - b.left, right: b.right - w.right, at: w.left, end: w.right };
      }),
    );
    expect(words).toHaveLength(2);
    for (const w of words) {
      expect(w.left, `${size.width}: a pile word's left room`).toBeGreaterThanOrEqual(2 * uiScale(size) - 0.5);
      expect(w.right, `${size.width}: a pile word's right room`).toBeGreaterThanOrEqual(2 * uiScale(size) - 0.5);
    }
    expect(words[1]!.at - words[0]!.end, `${size.width}: the two pile words apart`).toBeGreaterThanOrEqual(
      4 * uiScale(size) - 0.5,
    );
    const count = await chips.count();
    expect(count).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < count; i++) {
      const chip = chips.nth(i);
      await chip.scrollIntoViewIfNeeded();
      const c = await box(chip);
      expect(c.height).toBeGreaterThanOrEqual(56);
      const name = chip.locator(".strip-chip-name");
      const n = await box(name);
      // Cut short: its text runs past its own box (a pixel is left for rounding a line's height).
      const cut = await name.evaluate(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      );
      expect(cut, `${size.width}: ${await name.innerText()}`).toBe(false);
      expect(n.top).toBeGreaterThanOrEqual(c.top);
      expect(n.bottom).toBeLessThanOrEqual(c.bottom);
      expect(n.right).toBeLessThanOrEqual(c.right);
    }
    // Not only this hand's: every card name in the game fits whole on a chip, written in turn on the first chip.
    expect(CARD_NAMES.length).toBeGreaterThan(40);
    for (const name of CARD_NAMES) expect(name).toMatch(/\S/);
    expect(await namesThatDoNotFit(page, CARD_NAMES), `${size.width}`).toEqual([]);
    // Room to spare (#1022): the longest names still fit a chip made SPARE_PX narrower, so the strip has that much
    // width to give the next item. Measured at 1280x800 before the strip's gaps were tightened: about 6 px in CI's
    // wide fallback font, 9.9 in this PC's; after: 9.5 and 13.4.
    expect(await namesThatDoNotFit(page, CARD_NAMES, SPARE_PX), `${size.width} with ${SPARE_PX} px less`).toEqual([]);
  }
});

/** Every card's name in the game's content (packages/content/cards: each card's `text.name`). */
const CARD_NAMES: string[] = readdirSync(CARDS, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".json"))
  .map((file) => (JSON.parse(readFileSync(path.join(CARDS, file), "utf8")) as { text?: { name?: string } }).text?.name)
  .map((name) => name ?? "");

/** The width, in px, a chip must be able to lose and still show every card name whole. It is a floor, not headroom: CI's wide fallback font has about 9.5 px to spare since #1022 (about 6 before), so 8 leaves about 1.5. */
const SPARE_PX = 8;

/** The names that, written on the strip's first chip (made `narrower` px narrower), would run past it or be cut short. */
const namesThatDoNotFit = (page: Page, names: string[], narrower = 0): Promise<string[]> =>
  stripChips(page)
    .first()
    .evaluate(
      (chip, [all, less]) => {
        const name = chip.querySelector<HTMLElement>(".strip-chip-name")!;
        const was = name.textContent;
        const natural = chip.getBoundingClientRect().width;
        if (less > 0) {
          (chip as HTMLElement).style.flex = "none";
          (chip as HTMLElement).style.width = `${natural - less}px`;
        }
        const bad = all.filter((text) => {
          name.textContent = text;
          const c = chip.getBoundingClientRect();
          const n = name.getBoundingClientRect();
          const cut = name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1;
          return cut || n.top < c.top || n.bottom > c.bottom || n.right > c.right;
        });
        name.textContent = was;
        (chip as HTMLElement).style.flex = "";
        (chip as HTMLElement).style.width = "";
        return bad;
      },
      [names, narrower] as const,
    );
