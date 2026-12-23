// The drawn map (L2, #465) in the six-region game against the AI, at the phone and desktop sizes: 42 markers and the
// two home boxes, all drawn inside the map area, the plaques overlapping nothing where they show (#772); a tap on a
// region's open ground zooms in and "Whole map" goes back;
// the wheel zooms around the cursor without scrolling the page; a drag moves the map; two fingers pinch; and the
// countries a move touched light up. On the real-geography map (L3, #479), the world picture loads under the
// markers and its credit shows. With L2_SHOTS set to a folder, it saves a screenshot of each.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerTowardPlacing, countryButtons, questionOf, tapCountry, yourDecision } from "./answer.ts";
import { pulsesDone } from "./measure.ts";
import { drawnForms, mapForm, nextFrames, tapRegion } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

type View = { scale: number; x: number; y: number };
type Box = { left: number; top: number; right: number; bottom: number };

const SHOTS = process.env["L2_SHOTS"];

/** The shared start, then waits until the drawn map has fitted itself to the map area. */
async function startDrawnMap(page: Page, seed?: number): Promise<Locator> {
  const area = await startSixRegionGame(page, seed);
  await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
  return area;
}

/** Makes sure no panel lies over the map where the wheel and drag tests point. The sheet of L5 (#485) is gone since
 *  L10 (#490); its Details tab is a panel the strip's menu opens, closed until it is asked for. */
async function foldSheet(page: Page): Promise<void> {
  const close = page.getByRole("dialog", { name: "Game details" }).getByRole("button", { name: "Close", exact: true });
  if (await close.isVisible()) await close.click();
  await expect(page.getByRole("dialog", { name: "Game details" })).toBeHidden();
}

/** The view the wrapper's CSS transform shows: screen = drawing × scale + (x, y). */
async function viewOf(area: Locator): Promise<View> {
  const transform = await area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform);
  const m = /translate\((-?[\d.e-]+)px, (-?[\d.e-]+)px\) scale\(([\d.e-]+)\)/.exec(transform);
  if (!m) throw new Error(`not a map transform: ${transform}`);
  return { x: Number(m[1]), y: Number(m[2]), scale: Number(m[3]) };
}

async function boxOf(locator: Locator): Promise<Box> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  });
}

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const b = await boxOf(locator);
  return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
}

async function shoot(page: Page, name: string): Promise<void> {
  if (SHOTS === undefined) return;
  const size = page.viewportSize();
  await page.screenshot({ path: `${SHOTS}/l2-${size?.width}x${size?.height}-${name}.png` });
}

test("the whole map: 42 markers and both home boxes drawn inside the map area, plaques overlapping nothing, nothing sideways", async ({
  page,
}) => {
  const area = await startDrawnMap(page);
  const markers = area.locator(".dm-marker");
  await expect(markers).toHaveCount(42);
  await expect(area.locator(".dm-home .dm-sr")).toHaveText(["LIO home", "SAE home"]);

  // What is drawn: each country's plaque or badge (its tap target may reach further), and the home boxes.
  await expect(drawnForms(area)).toHaveCount(42);
  await pulsesDone(page);
  const view = await boxOf(area.locator(".dm-view"));
  const homes = await Promise.all((await area.locator(".dm-home").all()).map(boxOf));
  const forms = await Promise.all((await drawnForms(area).all()).map(boxOf));
  for (const b of [...forms, ...homes]) {
    expect(b.left).toBeGreaterThanOrEqual(view.left - 0.5);
    expect(b.right).toBeLessThanOrEqual(view.right + 0.5);
    expect(b.top).toBeGreaterThanOrEqual(view.top - 0.5);
    expect(b.bottom).toBeLessThanOrEqual(view.bottom + 0.5);
  }
  // Plaques show only where none overlaps another (#772); badges may touch, and a tap goes to the nearer centre.
  const { form, whole } = await mapForm(page);
  expect(whole).toBe(true);
  const apart = form === "plaque" ? [...forms, ...homes] : homes;
  for (let i = 0; i < apart.length; i++)
    for (let j = i + 1; j < apart.length; j++)
      expect(overlaps(apart[i]!, apart[j]!), `boxes ${i} and ${j}`).toBe(false);
  for (const home of homes) for (const f of forms) expect(overlaps(home, f), "a country over a home box").toBe(false);

  // Every short name fits its marker: none is cut off.
  const cutOff = await area
    .locator(".dm-name")
    .evaluateAll((names) =>
      names
        .filter((n) => n.scrollWidth > n.clientWidth + 1)
        .map((n) => `${n.textContent} ${n.scrollWidth}/${n.clientWidth}`),
    );
  expect(cutOff).toEqual([]);
  // The region buttons are the map's tap targets: each at least 44 px each way at the whole-map zoom.
  const regions = await Promise.all((await area.locator(".dm-region").all()).map(boxOf));
  expect(regions).toHaveLength(6);
  for (const r of regions) {
    expect(r.right - r.left).toBeGreaterThanOrEqual(44);
    expect(r.bottom - r.top).toBeGreaterThanOrEqual(44);
  }
  const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noSideScroll).toBe(true);
  await shoot(page, "whole");
});

test("the world picture loads under the markers, with the regions tinted and its credit in the toolbar", async ({
  page,
}) => {
  const area = await startDrawnMap(page);
  // The first picture; the sharper tiles over it (SharpTiles.tsx, #878) are pictures too, with no src until zoomed in.
  const picture = area.locator("img.dm-picture:not(.dm-sharp)");
  await expect
    .poll(() => picture.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth))
    .toBe(2800);
  await expect(area.locator(".dm-tint")).toHaveCount(6);
  await expect(area.locator(".dm-borders")).toHaveAttribute("d", /^M\d/);
  await expect(area.locator(".dm-credit")).toHaveText("Blue Marble imagery: NASA Earth Observatory");
  await expect(area.locator(".dm-credit")).toBeInViewport();
  await shoot(page, "world");
});

test("tapping a region zooms in on it, and Whole map goes back to the whole map", async ({ page }) => {
  const area = await startDrawnMap(page);
  const whole = await viewOf(area);
  await tapRegion(page, "Europe");
  await expect.poll(async () => (await viewOf(area)).scale).toBeGreaterThan(whole.scale * 1.5);
  await expect(area.locator('.dm-marker[data-country="poland"]')).toBeInViewport();
  await shoot(page, "zoomed");
  await area.getByRole("button", { name: "Whole map" }).click();
  expect(await viewOf(area)).toEqual(whole);
});

test("the wheel zooms in around the cursor and the page does not scroll", async ({ page }) => {
  const area = await startDrawnMap(page);
  await foldSheet(page);
  const before = await viewOf(area);
  // A whole pixel: the browser's wheel event reports its place in whole pixels, whatever the pointer was sent to.
  const centre = await centreOf(area.locator(".dm-view"));
  const cursor = { x: Math.round(centre.x), y: Math.round(centre.y) };
  const viewBox = await boxOf(area.locator(".dm-view"));
  const local = { x: cursor.x - viewBox.left, y: cursor.y - viewBox.top };
  const under = { x: (local.x - before.x) / before.scale, y: (local.y - before.y) / before.scale };
  const scrolls = () =>
    page.evaluate(() => [window.scrollY, document.querySelector('[data-testid="map-area"]')!.scrollTop]);
  const scrolledBefore = await scrolls();

  await page.mouse.move(cursor.x, cursor.y);
  await page.mouse.wheel(0, -300);
  await expect.poll(async () => (await viewOf(area)).scale).toBeGreaterThan(before.scale);
  const after = await viewOf(area);
  expect(under.x * after.scale + after.x).toBeCloseTo(local.x, 0);
  expect(under.y * after.scale + after.y).toBeCloseTo(local.y, 0);
  expect(await scrolls()).toEqual(scrolledBefore);
});

test("a drag moves the zoomed-in map without zooming, and is not a tap on the region under it", async ({ page }) => {
  const area = await startDrawnMap(page);
  await foldSheet(page);
  const whole = await viewOf(area);
  const centre = await centreOf(area.locator(".dm-view"));
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await viewOf(area)).scale).toBeGreaterThan(whole.scale);
  const before = await viewOf(area);

  await page.mouse.down();
  await page.mouse.move(centre.x + 80, centre.y + 10, { steps: 8 });
  await page.mouse.up();
  const after = await viewOf(area);
  expect(after.scale).toBe(before.scale);
  expect(after.x).not.toBe(before.x);
  // A tap on a region would have fitted it, changing the scale: the drag's click was not a tap.
  await nextFrames(page);
  expect((await viewOf(area)).scale).toBe(before.scale);
});

test("two fingers spread twice as far apart double the zoom", async ({ page }) => {
  const area = await startDrawnMap(page);
  const before = await viewOf(area);
  const centre = await centreOf(area.locator(".dm-view"));
  await area.locator(".dm-view").evaluate((el, c) => {
    const touch = (type: string, pointerId: number, x: number) =>
      el.dispatchEvent(
        new PointerEvent(type, {
          pointerId,
          pointerType: "touch",
          isPrimary: pointerId === 11,
          clientX: x,
          clientY: c.y,
          bubbles: true,
        }),
      );
    touch("pointerdown", 11, c.x - 40);
    touch("pointerdown", 12, c.x + 40);
    for (let step = 1; step <= 4; step++) {
      touch("pointermove", 11, c.x - 40 - step * 10);
      touch("pointermove", 12, c.x + 40 + step * 10);
    }
    touch("pointerup", 11, c.x - 80);
    touch("pointerup", 12, c.x + 80);
  }, centre);
  expect((await viewOf(area)).scale).toBeCloseTo(before.scale * 2, 2);
});

/** Whether the banner asks LIO to place influence, whose countries glow on the map (L7, #487). */
const placing = async (page: Page): Promise<boolean> =>
  /: place 1 influence/.test((await page.getByTestId("prompt").textContent()) ?? "");

/** Taps the glowing countries in turn until a placement is taken; the country placed in, or undefined. */
async function placeOnMap(page: Page): Promise<string | undefined> {
  const glowing = countryButtons(page);
  const count = await glowing.count();
  for (let i = 0; i < count; i++) {
    const country = (await glowing.nth(i).locator("xpath=..").getAttribute("data-country")) ?? undefined;
    if ((await tapCountry(page, glowing.nth(i))).taken) return country;
  }
  return undefined;
}

/**
 * The waiting decision's number, from its question's id: the engine names a decision "d" and the count of changes
 * the game had made when it made the decision (engine/src/decisions.ts), and each answer taken is one change.
 */
async function decisionNumber(page: Page): Promise<number | undefined> {
  const question = questionOf(page).locator('[id^="decision-d"][id$="-question"]');
  if ((await question.count()) === 0) return undefined;
  const match = /^decision-d(\d+)-question$/.exec((await question.first().getAttribute("id")) ?? "");
  return match ? Number(match[1]) : undefined;
}

/**
 * Plays LIO's choices, placing influence where it can, until `count` placements were each seen lit. Each answer is
 * waited for until it is taken, so the screen is never read before its redraw. When the decision then waiting was
 * made by the placement itself (its number is one more than the number of the decision the placement answered), the
 * frame shown is the one the placement made, so its country must be lit. Once a later frame shows (the turn went on,
 * or the rival moved), that frame's own events decide what is lit. Returns the countries seen lit, in order.
 */
async function placeAndWatch(page: Page, area: Locator, count: number): Promise<string[]> {
  const lit: string[] = [];
  for (let step = 0; step < 60 && lit.length < count; step++) {
    // A choice to make: a button in the decision's region, or a card in the hand strip whose choices are on it
    // when it is lifted (L6, #486).
    await expect(yourDecision(page)).toBeVisible();
    // A placing: tap a glowing country on the map (L7, #487); the tap waits until its answer is taken.
    if (await placing(page)) {
      const answered = await decisionNumber(page);
      const country = await placeOnMap(page);
      if (country === undefined) throw new Error("every glowing country was refused");
      if (answered === undefined || (await decisionNumber(page)) !== answered + 1) continue;
      await expect(area.locator(`.dm-marker[data-country="${country}"]`)).toHaveAttribute("data-touched", "true");
      lit.push(country);
      continue;
    }
    await answerTowardPlacing(page);
  }
  return lit;
}

test("placing influence lights up the country it was placed in", async ({ page }) => {
  // Seeded, so the game is the same every run and reaches three placements, each seen lit, well before it ends (#494).
  const area = await startDrawnMap(page, 1);
  // The rival placed its opening influence first, and its countries stay outlined until the player acts
  // (moveNotHidden.test.ts): the player's own three must be others, so a country seen lit was lit by its placement.
  const rivals = await area
    .locator(".dm-marker[data-touched]")
    .evaluateAll((all) => all.map((m) => (m as HTMLElement).dataset["country"]!));
  const lit = await placeAndWatch(page, area, 3);
  expect(lit).toHaveLength(3);
  expect(lit.filter((country) => rivals.includes(country))).toEqual([]);
  await expect(area.locator(`.dm-marker[data-country="${lit[2]}"]`)).toHaveAttribute("data-touched", "true");
  await shoot(page, "highlight");
});
