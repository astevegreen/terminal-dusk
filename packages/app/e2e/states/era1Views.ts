// The looks a player takes while a play waits on them (#785; not a test file: only *.e2e.ts files are tests): the log
// (pinned too, on a large screen) and a card opened from it, Details, the map's List, a region zoomed into with its
// header, a country's details, a card opened from Discard and from Removed, and a closed region. Each is opened,
// checked (stateChecks.ts) and closed again, once per run, so the game goes on from the same screen. Era 1's run takes
// every look under the state names of era1States.ts; the later eras' run (laterEraRoute.ts) takes some of them, under
// names that say the theme they were seen in (`LookOptions`).
import { expect } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { liftedCard, pileButton, pileSheet } from "../answer.ts";
import { loadedSharpness, MIN_GAIN, sharpness, wheelToDeepest } from "../deepZoom.ts";
import { mapForm, tapMiddle, tapRegion } from "../mapTaps.ts";
import { logButton, openDetails } from "../menu.ts";
import { checkState } from "./stateChecks.ts";
import type { StateRun } from "./stateChecks.ts";

/** The region zoomed into: the board's first, which has countries from the first turn. */
export const REGION = "Europe";

const mapArea = (page: Page): Locator => page.getByTestId("map-area");
const tool = (page: Page, name: string): Locator => mapArea(page).getByRole("button", { name, exact: true });
const logDrawer = (page: Page): Locator => page.getByRole("dialog", { name: "Game log" });
const header = (page: Page): Locator => page.getByRole("navigation", { name: "Region shown" });

/** Which looks a run takes, and the name each state is checked under. Left out: every look, by its own name. */
export type LookOptions = { only?: readonly string[]; name?: (state: string) => string };

type Look = { page: Page; testInfo: TestInfo; run: StateRun; options: LookOptions };

/** Whether the run takes the look `state` and has not taken it yet. */
function wants({ run, options }: Look, state: string): boolean {
  if (options.only !== undefined && !new Set(options.only).has(state)) return false;
  return !run.seen.includes(named(options, state));
}

const named = (options: LookOptions, state: string): string => options.name?.(state) ?? state;

const check = (look: Look, state: string): Promise<void> =>
  checkState(look.page, look.testInfo, look.run, named(look.options, state));

/** Closes the card lifted from the log or a pile with its Close. */
export async function closeLifted(page: Page): Promise<void> {
  await liftedCard(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(liftedCard(page)).toHaveCount(0);
}

/** The log, pinned at the side on a large screen, and a card opened from it. */
async function lookAtLog(look: Look): Promise<void> {
  const { page } = look;
  const large = page.viewportSize()!.width >= 1200;
  const wantPin = large && wants(look, "the log pinned");
  const wantCard = wants(look, "card opened from the log");
  if (!wants(look, "the log") && !wantPin && !wantCard) return;
  await logButton(page).click();
  await expect(logDrawer(page)).toBeVisible();
  if (wants(look, "the log")) await check(look, "the log");
  if (wantPin) {
    await logDrawer(page).locator(".game-drawer-pin").click();
    await expect(logDrawer(page).locator(".game-drawer-pin")).toHaveText("Unpin");
    await check(look, "the log pinned");
    await logDrawer(page).locator(".game-drawer-pin").click();
    await expect(logDrawer(page).locator(".game-drawer-pin")).toHaveText("Pin");
  }
  const cards = logDrawer(page).locator(".log-card");
  if (!wantCard || (await cards.count()) === 0) {
    await logDrawer(page).getByRole("button", { name: "Close", exact: true }).click();
    await expect(logDrawer(page)).toBeHidden();
    return;
  }
  // Opening a card closes the drawer (logCards.e2e.ts).
  await cards.first().click();
  await expect(liftedCard(page)).toHaveCount(1);
  await check(look, "card opened from the log");
  await closeLifted(page);
  await expect(logDrawer(page)).toBeHidden();
}

/** Details, from the menu. */
async function lookAtDetails(look: Look): Promise<void> {
  const { page } = look;
  if (!wants(look, "Details")) return;
  await openDetails(page);
  const details = page.getByRole("dialog", { name: "Game details" });
  await expect(details).toBeVisible();
  await check(look, "Details");
  await details.getByRole("button", { name: "Close", exact: true }).click();
  await expect(details).toBeHidden();
}

/** The map's List, then back to the map. */
async function lookAtList(look: Look): Promise<void> {
  const { page } = look;
  if (!wants(look, "List view")) return;
  await tool(page, "List").click();
  await expect(tool(page, "List")).toHaveAttribute("aria-pressed", "true");
  await check(look, "List view");
  await tool(page, "Map").click();
  await expect(tool(page, "Map")).toHaveAttribute("aria-pressed", "true");
}

/** The whole map: a closed region's label shows there, when escalation has closed one. */
async function lookAtWholeMap(look: Look): Promise<void> {
  const { page } = look;
  await tool(page, "Whole map").click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  if (wants(look, "closed region") && (await mapArea(page).locator(".dm-label-closed:visible").count()) > 0)
    await check(look, "closed region");
}

/** The index among the map's markers of a country of `region` whose marker is clear of the header and inside the
 *  map's view, or -1. */
export const countryInView = (page: Page, region: string): Promise<number> =>
  mapArea(page)
    .locator(".dm-marker")
    .evaluateAll((markers, name) => {
      const view = document.querySelector(".dm-view")!.getBoundingClientRect();
      const head = document.querySelector(".dm-head")?.getBoundingClientRect();
      return markers.findIndex((m) => {
        const r = m.getBoundingClientRect();
        const inView = r.left >= view.left && r.right <= view.right && r.top >= view.top && r.bottom <= view.bottom;
        const clear = head === undefined || r.top >= head.bottom || r.bottom <= head.top;
        return inView && clear && m.querySelector(".dm-sr")!.textContent!.includes(`: ${name}, LIO `);
      });
    }, region);

/** A region zoomed into from the whole map, with its header, then a country's details there. */
async function lookAtRegion(look: Look): Promise<void> {
  const { page } = look;
  if (!wants(look, "zoomed region with its header") && !wants(look, "country details")) return;
  await tapRegion(page, REGION);
  await expect(header(page)).toBeVisible();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  if (wants(look, "zoomed region with its header")) await check(look, "zoomed region with its header");
  if (!wants(look, "country details")) return;
  const index = await countryInView(page, REGION);
  expect(index, `a country of ${REGION} in view`).toBeGreaterThanOrEqual(0);
  const marker = mapArea(page).locator(".dm-marker").nth(index);
  await tapMiddle(page, marker.locator(".dm-tap"));
  const details = mapArea(page).locator(".dm-details-box");
  await expect(details).toBeVisible();
  await check(look, "country details");
  await details.locator(".dm-details-close").click();
  await expect(details).toBeHidden();
}

/**
 * The map zoomed all the way in over the middle of the screen, from the region just looked at (#878): the picture
 * must be sharp there, so every later screen change is checked zoomed in too (the owner, 3 Dec 2026). Where the
 * screen shows the first picture larger than its own pixels, the sharper tiles for what is on screen must have loaded,
 * and show the world MIN_GAIN times sharper. This walk also runs on large screens (bigScreenStates.e2e.ts), which zoom
 * deeper than the phone and 1280x800 sizes MAX_MAGNIFICATION is measured at (sharpZoom.e2e.ts).
 */
async function lookAtDeepZoom(look: Look): Promise<void> {
  const { page } = look;
  if (!wants(look, "zoomed all the way in")) return;
  const area = mapArea(page);
  const box = (await area.locator(".dm-view").boundingBox())!;
  await wheelToDeepest(page, area, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  if ((await sharpness(area)).first > 1.05) {
    const sharp = await loadedSharpness(area);
    expect(sharp.first / sharp.worst, "how much sharper the tiles are at the deepest zoom").toBeGreaterThanOrEqual(
      MIN_GAIN,
    );
  }
  await check(look, "zoomed all the way in");
}

/** A card opened from a pile's sheet, when the pile has one. */
async function lookAtPile(look: Look, pile: "discard" | "removed"): Promise<void> {
  const { page } = look;
  const state = pile === "discard" ? "card opened from Discard" : "card opened from Removed";
  if (!wants(look, state)) return;
  const count = Number(await pileButton(page, pile).locator(".strip-pile-count").innerText());
  if (count === 0) return;
  await pileButton(page, pile).click();
  await expect(pileSheet(page, pile)).toBeVisible();
  await pileSheet(page, pile).locator(".pile-card").first().click();
  await expect(liftedCard(page)).toHaveCount(1);
  await check(look, state);
  await closeLifted(page);
}

/** Every look not yet taken in this run (of those `options.only` names), each closed again; the map is left on the
 *  whole map. */
export async function lookAround(
  page: Page,
  testInfo: TestInfo,
  run: StateRun,
  options: LookOptions = {},
): Promise<void> {
  const look = { page, testInfo, run, options };
  await lookAtLog(look);
  await lookAtDetails(look);
  await lookAtList(look);
  await lookAtPile(look, "discard");
  await lookAtPile(look, "removed");
  await lookAtWholeMap(look);
  await lookAtRegion(look);
  await lookAtDeepZoom(look);
  await tool(page, "Whole map").click();
}
