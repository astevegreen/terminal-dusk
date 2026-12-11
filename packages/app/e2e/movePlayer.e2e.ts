// The move player (#885; docs/design/screen-layout.md, "The move player"), at 844x390 and 1280x800, on the real game
// view (e2e/moves/): SAE's move of three placements, one frame each as a game against the AI brings them, plays one
// placement at a time at Normal, its line in the thin banner, its country lit and the map on its region, then shows
// LIO's decision on the new numbers with the map whole again. Skip jumps to the end; Instant and reduced motion show
// the end at once with nothing moving; the menu's speed is kept between games. Every other suite runs at Instant
// (playwright.config.ts).
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { decisionButtons } from "./answer.ts";
import { mapForm } from "./mapTaps.ts";
import { box, shoot } from "./measure.ts";
import { menuBody, openMenu } from "./menu.ts";
import type { MovesPage } from "./moves/moves.tsx";

type Speed = "slow" | "normal" | "fast" | "instant";

/** What the screen showed, each time it changed while the move played. */
type Seen = { line: string | null; lit: string; whole: boolean; region: string | null };

/** Opens the test page with the move speed saved as `speed` (null: as the run's other suites keep it, Instant). */
async function openMoves(page: Page, speed: Speed | null): Promise<void> {
  if (speed !== null) await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/moves/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const movesPage = (page: Page): Promise<Pick<MovesPage, "placements" | "after">> =>
  page.evaluate(() => {
    const { placements, after } = (window as unknown as { movesPage: MovesPage }).movesPage;
    return { placements, after };
  });

/** Starts noting what the screen shows on every frame the browser draws, then brings SAE's move. */
async function aiMove(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: Seen[] = [];
    const tick = (): void => {
      const world = document.querySelector<HTMLElement>('[data-testid="map-area"] .dm-world');
      const now: Seen = {
        line: document.querySelector('[data-testid="beat-line"]')?.textContent ?? null,
        lit: [...document.querySelectorAll<HTMLElement>('[data-touched="true"]')]
          .map((m) => m.dataset["country"])
          .join(","),
        whole: world?.dataset["whole"] === "true",
        region: document.querySelector<HTMLElement>(".dm-head-region[data-current]")?.dataset["region"] ?? null,
      };
      const last = seen.at(-1);
      if (!last || Object.entries(now).some(([k, v]) => last[k as keyof Seen] !== v)) seen.push(now);
      requestAnimationFrame(tick);
    };
    tick();
    Object.assign(window, { seen });
    (window as unknown as { movesPage: MovesPage }).movesPage.aiMove();
  });
}

const seen = (page: Page): Promise<Seen[]> => page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);
const beatLine = (page: Page): Locator => page.getByTestId("beat-line");
const skipButton = (page: Page): Locator => page.getByTestId("move-skip");
const lineOf = (name: string): string => `SAE placed 1 influence in ${name} for 1 point.`;

/** The move has ended: no line, LIO's decision there, each placed country on its new number, the map whole. */
async function expectEnd(page: Page): Promise<void> {
  const { placements, after } = await movesPage(page);
  await expect(beatLine(page)).toHaveCount(0);
  await expect(decisionButtons(page).getByText("Yes", { exact: true })).toBeVisible();
  for (const { country } of placements) {
    await expect(page.locator(`.dm-marker[data-country="${country}"] .dm-sr`)).toContainText(`SAE ${after[country]},`);
  }
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
}

test("an AI move with several placements plays them in order, on the map's region for each, and ends on the right numbers", async ({
  page,
}, testInfo) => {
  await openMoves(page, "normal");
  const { placements } = await movesPage(page);
  await aiMove(page);
  await expect(beatLine(page)).toHaveText(lineOf(placements[0]!.name));
  await expect(decisionButtons(page)).toHaveCount(0);
  await shoot(page, testInfo, "885", "beat");
  await expectEnd(page);
  await shoot(page, testInfo, "885", "end");

  const shown = await seen(page);
  const lines = shown.map((s) => s.line).filter((line, i, all) => line !== null && line !== all[i - 1]);
  expect(lines).toEqual(placements.map((p) => lineOf(p.name)));
  for (const { country, name, region } of placements) {
    const during = shown.filter((s) => s.line === lineOf(name));
    expect(
      during.some((s) => s.lit === country && !s.whole && s.region === region),
      `${name}: lit alone, with the map on ${region}`,
    ).toBe(true);
  }
});

test("Skip by the banner's line jumps to the end of the move", async ({ page }) => {
  await openMoves(page, "slow");
  const { placements } = await movesPage(page);
  await aiMove(page);
  await expect(beatLine(page)).toHaveText(lineOf(placements[0]!.name));
  // Skip is a full tap target; the line is whole, and what is drawn of the two stays under the status strip.
  const skip = await box(skipButton(page));
  expect(skip.width).toBeGreaterThanOrEqual(44);
  expect(skip.height).toBeGreaterThanOrEqual(44);
  expect(await beatLine(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const strip = await box(page.getByTestId("status-bar"));
  for (const drawn of [beatLine(page), page.locator(".game-beat-skip-face")]) {
    expect((await box(drawn)).top).toBeGreaterThanOrEqual(strip.bottom - 1);
  }
  await skipButton(page).click();
  await expectEnd(page);
  // No later placement had its turn.
  const lines = (await seen(page)).map((s) => s.line);
  expect(lines).not.toContain(lineOf(placements[1]!.name));
});

test("a tap on the map jumps to the end of the move", async ({ page }) => {
  await openMoves(page, "slow");
  const { placements } = await movesPage(page);
  await aiMove(page);
  await expect(beatLine(page)).toHaveText(lineOf(placements[0]!.name));
  await page.locator(".dm-view").click({ position: { x: 10, y: 10 } });
  await expectEnd(page);
});

test("a drag of the map only moves the map: the click that ends it does not skip the move (agy on #895)", async ({
  page,
}) => {
  await openMoves(page, "slow");
  const { placements } = await movesPage(page);
  await aiMove(page);
  await expect(beatLine(page)).toHaveText(lineOf(placements[0]!.name));
  const view = await box(page.locator(".dm-view"));
  const [x, y] = [view.left + view.width / 2, view.top + view.height / 2];
  const before = await page.locator(".dm-world").evaluate((el) => getComputedStyle(el).transform);
  await page.evaluate(() => {
    const clicks = { n: 0 };
    document.addEventListener("click", () => (clicks.n += 1), true);
    Object.assign(window, { clicks });
  });
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step++) await page.mouse.move(x - step * 10, y - step * 5);
  await page.mouse.up();
  // The browser sent the click that ends the drag, and the map moved.
  expect(await page.evaluate(() => (window as unknown as { clicks: { n: number } }).clicks.n)).toBe(1);
  expect(await page.locator(".dm-world").evaluate((el) => getComputedStyle(el).transform)).not.toBe(before);
  // A tap's skip comes on the next turn of the browser's loop; two drawn frames later the move plays on: the same
  // beat, and the decision still waits.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(beatLine(page)).toHaveText(lineOf(placements[0]!.name));
  await expect(decisionButtons(page)).toHaveCount(0);
});

test("at Instant the move shows at once, with no line and the map never moving", async ({ page }) => {
  await openMoves(page, null);
  await aiMove(page);
  await expectEnd(page);
  const shown = await seen(page);
  expect(shown.every((s) => s.line === null && s.whole)).toBe(true);
});

test("with reduced motion the move shows at once at any speed, and the menu says why", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMoves(page, "slow");
  await aiMove(page);
  await expectEnd(page);
  const shown = await seen(page);
  expect(shown.every((s) => s.line === null && s.whole)).toBe(true);
  await openMenu(page);
  await expect(menuBody(page).getByText("Your device asks for less motion, so moves show at once.")).toBeVisible();
});

test("the menu offers Slow, Normal, Fast and Instant as full taps, and keeps the choice for the next game", async ({
  page,
}, testInfo) => {
  await openMoves(page, null);
  await openMenu(page);
  const group = menuBody(page).getByRole("group", { name: "Move speed" });
  await expect(group.getByRole("radio")).toHaveCount(4);
  await expect(group.getByRole("radio", { name: "Instant" })).toBeChecked();
  const labels = await group
    .locator("label")
    .evaluateAll((all) => all.map((l) => ({ name: l.textContent, ...l.getBoundingClientRect().toJSON() })));
  expect(labels.map((l) => l.name)).toEqual(["Slow", "Normal", "Fast", "Instant"]);
  expect(labels.filter((l) => l.width < 44 || l.height < 44)).toEqual([]);
  await shoot(page, testInfo, "885", "menu");
  await group.getByText("Slow", { exact: true }).click();
  await expect(group.getByRole("radio", { name: "Slow" })).toBeChecked();
  await page.reload();
  await expect(page.getByTestId("map-area")).toBeVisible();
  await openMenu(page);
  await expect(
    menuBody(page).getByRole("group", { name: "Move speed" }).getByRole("radio", { name: "Slow" }),
  ).toBeChecked();
});
