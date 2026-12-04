// The checks every screen state gets (#785; not a test file: only *.e2e.ts files are tests), shared by the Era 1 run
// and the later eras' run. In each state: no text overflows its box or is cut by CSS (no clipping, no
// `text-overflow: ellipsis`) except the online deadline line; every tap target is at least 44 px each way; the boxes
// of the pieces whose size does not depend on the game's content are recorded, so a run in another era's theme can be
// compared with them; and a screenshot is saved and attached. Problems are collected, not thrown, so one run names
// every state that fails, and `finish` fails the test if any state had a problem or was never reached.
import { expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { cutText, shortenedChips } from "./cutText.ts";
import type { CutOptions } from "./cutText.ts";
import { sizedBoxes } from "./sizedPieces.ts";
import type { SizedBox } from "./sizedPieces.ts";

/** The pieces whose position and size do not depend on the game's content (#785, "Changing era moves nothing"). */
export const FIXED_PIECES = {
  statusStrip: ".game-top",
  banner: '[data-testid="prompt"]',
  handStrip: ".game-strip",
  mapTools: ".dm-tools",
  regionHeader: ".dm-head",
  logDrawer: ".game-drawer:not(.game-details)",
  detailsDrawer: ".game-details",
  lioEmblem: '.game-top .side-emblem[data-side="lio"]',
  saeEmblem: '.game-top .side-emblem[data-side="sae"]',
} as const;

export type Box = { x: number; y: number; width: number; height: number };
export type FixedBoxes = Partial<Record<keyof typeof FIXED_PIECES, Box>>;

/** The boxes of the fixed pieces showing now, to a tenth of a pixel; a piece not on screen is left out. */
export const fixedBoxes = (page: Page): Promise<FixedBoxes> =>
  page.evaluate((pieces) => {
    const out: Record<string, Box> = {};
    const tenth = (n: number): number => Math.round(n * 10) / 10;
    for (const [name, selector] of Object.entries(pieces)) {
      const el = [...document.querySelectorAll(selector)].find((e) => e.checkVisibility({ visibilityProperty: true }));
      if (!el) continue;
      const r = el.getBoundingClientRect();
      out[name] = { x: tenth(r.x), y: tenth(r.y), width: tenth(r.width), height: tenth(r.height) };
    }
    return out;
  }, FIXED_PIECES);

/** Every visible tap target smaller than 44 px either way, by its name: buttons, menus, links and labelled inputs. */
export const smallTargets = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const targets = document.querySelectorAll('button, summary, a[href], [role="button"], select, input');
    const small: string[] = [];
    for (const target of targets) {
      // An input's tap target is the label around it.
      const el = target instanceof HTMLInputElement ? (target.closest("label") ?? target) : target;
      if (target instanceof HTMLInputElement && target.type === "hidden") continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 44 && r.height >= 44) continue;
      const label = (target.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
      small.push(`${label} is ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return [...new Set(small)];
  });

/** One run's states: what was reached, each state's problems and its fixed boxes. */
export type StateRun = {
  prefix: string;
  seen: string[];
  problems: string[];
  boxes: Record<string, FixedBoxes>;
  /** Each state's sized pieces (sizedPieces.ts), for the big-screen run. */
  sized: Record<string, Record<string, SizedBox>>;
};

export const newRun = (prefix: string): StateRun => ({ prefix, seen: [], problems: [], boxes: {}, sized: {} });

const fileName = (state: string): string =>
  state
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");

/** Saves a screenshot of the page in the test's output (and in SHOTS_DIR when set) and attaches it. */
export async function shootState(page: Page, testInfo: TestInfo, prefix: string, state: string): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const file = `${prefix}-${fileName(state)}-${width}.png`;
  const path = testInfo.outputPath(file);
  await page.screenshot({ path });
  // SHOTS_DIR keeps a copy outside the test output, for a pull request's screenshots and contact sheet.
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/${file}` });
  await testInfo.attach(`${state} ${width}x${height}`, { path, contentType: "image/png" });
}

/** Waits until every animation that ends has ended: a drawer sliding in, a sheet opening, the pulse on the countries
 *  a move touched. Endless ones (Era 1's cursor blink) are left running. */
export const settle = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const ending = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(ending.map((a) => a.finished.catch(() => undefined)));
  });

/** Two selectors as one, either left out. */
const either = (a: string | undefined, b: string | undefined): string | undefined =>
  [a, b].filter((s) => s !== undefined).join(", ") || undefined;

/**
 * Runs every check on the state showing now, records its boxes and screenshot, and marks it reached. `options` adds
 * to what every state excuses: the hand strip's card names below the large screen (shortenedChips).
 */
export async function checkState(
  page: Page,
  testInfo: TestInfo,
  run: StateRun,
  state: string,
  options: CutOptions = {},
): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  const chips = shortenedChips(page.viewportSize()!.width);
  const excused = {
    mayBeCut: either(chips.mayBeCut, options.mayBeCut),
    mayShorten: either(chips.mayShorten, options.mayShorten),
  };
  for (const problem of await cutText(page, excused)) run.problems.push(`${state}: ${problem}`);
  for (const problem of await smallTargets(page)) run.problems.push(`${state}: tap target ${problem}`);
  run.boxes[state] = await fixedBoxes(page);
  run.sized[state] = await sizedBoxes(page);
  await shootState(page, testInfo, run.prefix, state);
  if (!run.seen.includes(state)) run.seen.push(state);
}

/** Attaches the fixed boxes of every state, then fails if a state had a problem or a listed state was never reached. */
export async function finish(testInfo: TestInfo, run: StateRun, listed: readonly string[]): Promise<void> {
  const { width } = testInfo.project.use.viewport ?? { width: 0 };
  await testInfo.attach(`fixed boxes ${run.prefix} ${width}`, {
    body: JSON.stringify(run.boxes, null, 2),
    contentType: "application/json",
  });
  // Both at once, so one failing run names every problem and every state it missed.
  expect({
    "text cut or overflowing, or a tap target under 44 px": run.problems,
    "listed states the run never reached": listed.filter((state) => !run.seen.includes(state)),
  }).toEqual({
    "text cut or overflowing, or a tap target under 44 px": [],
    "listed states the run never reached": [],
  });
}
