// Influence shows on the country as it lands (#887), at 844x390 and 1280x800, on the real game view (e2e/influence/):
// SAE spends 3 points, one frame each as a game against the AI brings them. Each placement shows its "+1" on the right
// country, in order, the banner counts the points down, the intervention shows its draw first and then its result, and
// the countries the move touched stay outlined until LIO's first action. The map follows each event's region, so the
// countries are seen zoomed in. With SHOTS_DIR set, a "+1" mid-beat and the outlines after the move are saved there.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { decisionButtons } from "./answer.ts";
import type { InfluencePage, Spot } from "./influence/influence.tsx";

async function openInfluence(page: Page, speed: string): Promise<Spot[]> {
  await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/influence/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.spots);
}

/** Notes, on every frame the browser draws, which country shows a rise and what it says. */
async function watchRises(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = [];
    const tick = (): void => {
      const count = document.querySelector('[data-testid="beat-points"]')?.textContent;
      if (count != null && !seen.includes(count)) seen.push(count);
      for (const rise of document.querySelectorAll<HTMLElement>(".dm-rise, .dm-draw")) {
        const note = `${rise.closest<HTMLElement>(".dm-marker")?.dataset["country"]}:${rise.textContent}`;
        if (!seen.includes(note)) seen.push(note);
      }
      requestAnimationFrame(tick);
    };
    tick();
    Object.assign(window, { rises: seen });
  });
}

const marker = (page: Page, country: string): Locator => page.locator(`.dm-marker[data-country="${country}"]`);
const points = (page: Page): Locator => page.getByTestId("beat-points");
const lit = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.dm-marker[data-touched="true"]')]
      .map((m) => m.dataset["country"] ?? "")
      .sort(),
  );

async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env["SHOTS_DIR"];
  if (dir === undefined) return;
  await page.screenshot({ path: `${dir}/887-${name}-${page.viewportSize()!.width}.png` });
}

test("each placement shows its +1 on its country in turn, with the points counting down, and the outlines stay until the player acts", async ({
  page,
}) => {
  const [first, second, third] = (await openInfluence(page, "normal")) as [Spot, Spot, Spot];
  await watchRises(page);
  await page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.aiMove());

  // The first placement: its +1 on its country, in SAE's colour, with the map zoomed into its region.
  await expect(points(page)).toHaveText("SAE: 3 points, 3 left");
  const rise = marker(page, first.country).locator(".dm-rise");
  await expect(rise).toHaveText("+1");
  await expect(rise).toHaveAttribute("data-side", "sae");
  expect(await page.locator('[data-testid="map-area"] .dm-world').getAttribute("data-whole")).not.toBe("true");
  const [riseBox, markerBox, area] = await Promise.all([
    rise.boundingBox(),
    marker(page, first.country).boundingBox(),
    page.getByTestId("map-area").boundingBox(),
  ]);
  const centre = riseBox!.x + riseBox!.width / 2;
  expect(centre).toBeGreaterThanOrEqual(markerBox!.x);
  expect(centre).toBeLessThanOrEqual(markerBox!.x + markerBox!.width);
  expect(riseBox!.x).toBeGreaterThanOrEqual(area!.x);
  expect(riseBox!.x + riseBox!.width).toBeLessThanOrEqual(area!.x + area!.width);

  // The move ends: the decision waits, and the three countries stay outlined, however long it is left.
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  await expect(page.getByTestId("move-beat")).toHaveCount(0);
  expect(await lit(page)).toEqual([first.country, second.country, third.country].sort());
  // Once every animation has run its course (the pulse and the sweeps), the outlines are still there.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => null)),
    ),
  );
  expect(await lit(page)).toEqual([first.country, second.country, third.country].sort());
  await expect(page.locator(".dm-rise")).toHaveCount(0);
  await shot(page, "outlines");
  const seen = await page.evaluate(() => (window as unknown as { rises: string[] }).rises);
  // In order: the points count down as each country's +1 comes, and the intervention's draw came before its result.
  expect(seen).toEqual([
    "SAE: 3 points, 3 left",
    "SAE: 3 points, 2 left",
    `${first.country}:+1`,
    "SAE: 3 points, 1 left",
    `${second.country}:+1`,
    "SAE: 3 points, 0 left",
    `${third.country}:Draw 4`,
    `${third.country}:+1`,
  ]);

  // The player's first action: the outlines go.
  await decisionButtons(page).getByText("Yes", { exact: true }).click();
  expect(await lit(page)).toHaveLength(3);
  await page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.playerActs());
  await expect.poll(() => lit(page)).toEqual([]);
});

test("a +1 held mid-beat, for the picture, sits on its country", async ({ page }) => {
  const [first] = (await openInfluence(page, "slow")) as [Spot];
  await page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.aiMove());
  const rise = marker(page, first.country).locator(".dm-rise");
  await expect(rise).toHaveText("+1");
  // Hold the rise at the top of its fade.
  await rise.evaluate((el) =>
    el.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 300;
    }),
  );
  await shot(page, "plus-one");
  const [box, at] = await Promise.all([rise.boundingBox(), marker(page, first.country).boundingBox()]);
  expect(Math.abs(box!.x + box!.width / 2 - (at!.x + at!.width / 2))).toBeLessThan(at!.width / 2);
});

test("at Instant the move shows the new numbers and the outlines at once, with nothing rising", async ({ page }) => {
  const spots = await openInfluence(page, "instant");
  await page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.aiMove());
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  await expect(page.locator(".dm-rise")).toHaveCount(0);
  expect(await lit(page)).toEqual(spots.map((s) => s.country).sort());
});

test("with reduced motion the move shows at once, outlined, and nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const spots = await openInfluence(page, "slow");
  await page.evaluate(() => (window as unknown as { influencePage: InfluencePage }).influencePage.aiMove());
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  await expect(page.locator(".dm-rise")).toHaveCount(0);
  expect(await lit(page)).toEqual(spots.map((s) => s.country).sort());
});
