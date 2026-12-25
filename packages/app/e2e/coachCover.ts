// What lies over what between the tutorial's coach and the rest of the screen, for tutorialCoachCard.e2e.ts (#1106).
// Not a test file: only *.e2e.ts files are tests.
import type { Page } from "@playwright/test";

/** Waits past the coach's settle time (coachSettle.ts) and two frames, so the panel stands where it will stay. */
export const settled = (page: Page): Promise<unknown> =>
  page.evaluate(
    () =>
      new Promise((done) => {
        setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(done)), 250);
      }),
  );

/** What is drawn over the panel, by what a tap would hit on points 8 px apart. */
const overThePanel = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(".tutorial-coach")!;
    const box = panel.getBoundingClientRect();
    const found = new Set<string>();
    for (let y = box.top + 4; y < box.bottom - 3; y += 8) {
      for (let x = box.left + 4; x < box.right - 3; x += 8) {
        const top = document.elementFromPoint(x, y);
        if (!panel.contains(top)) found.add(`over the coach: ${top?.tagName}.${top?.getAttribute("class") ?? ""}`);
      }
    }
    return [...found];
  });

/** What the panel covers: a button that may be asked for, the card's name and text, a chip or banner. */
const underThePanel = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const box = document.querySelector(".tutorial-coach")!.getBoundingClientRect();
    const meets = (r: DOMRect): boolean =>
      r.width > 0 && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
    const card = ".game-lifted";
    const covered = {
      "a button": `${card} button, [data-testid="decision"] button, [data-testid="played-tab"] button`,
      "the card's name or text": `${card} .lifted-head, ${card} .card-points-why, ${card} .card-player-text, ${card} .card-body > .hand-card-rules`,
      "a chip or banner": ".lasting-chips > li:not([data-out]) > *, .move-summary",
    };
    return Object.entries(covered).flatMap(([what, selector]) =>
      [...document.querySelectorAll(selector)]
        .filter((el) => meets(el.getBoundingClientRect()))
        .map((el) => `coach over ${what}: ${(el.textContent ?? "").slice(0, 30)}`),
    );
  });

/** A card that scrolls inside, so its buttons or text are cut off (the card's face never needs to). */
const cardScrolls = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll(".game-lifted:not([hidden])")]
      .filter((card) => card.scrollHeight > card.clientHeight + 1)
      .map((card) => `the card scrolls inside: ${card.scrollHeight - card.clientHeight} px more`),
  );

/**
 * Whether the middle of a glowing country lies under the panel although there is a place for a panel that would cover
 * none. A map full of glowing countries can leave no such place on a phone, and then the coach has to lie over some.
 */
const overAGlow = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const shown = (selector: string): DOMRect[] =>
      [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    const glows = shown('.dm-marker[data-pick="glow"], .map-badge[data-pick="glow"]').map(
      (r) => new DOMRect((r.left + r.right) / 2, (r.top + r.bottom) / 2),
    );
    const meets = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const holds = (box: DOMRect): boolean =>
      glows.some((g) => g.x > box.left && g.x < box.right && g.y > box.top && g.y < box.bottom);
    if (!holds(document.querySelector(".tutorial-coach")!.getBoundingClientRect())) return [];
    const top = Math.max(...shown(".game-top, .game-prompt").map((r) => r.bottom)) + 4;
    const bottom = Math.min(innerHeight, ...shown(".game-bottom, .game-banner").map((r) => r.top)) - 4;
    const keep = shown(
      '.dm-tools, .dm-header, .lasting-chips > li:not([data-out]) > *, .move-summary, .game-lifted, [data-testid="played-tab"]',
    );
    // The shortest panel the coach takes beside its piece (coachPlace.ts, MIN_BESIDE), at every spot on an 8 px grid.
    for (let y = top; y + 120 <= bottom; y += 8) {
      for (let x = 4; x + 300 <= innerWidth - 4; x += 8) {
        const spot = new DOMRect(x, y, 300, 120);
        if (!holds(spot) && !keep.some((box) => meets(spot, box))) return ["coach over a glowing country"];
      }
    }
    return [];
  });

/** Everything wrong on the screen now, in words. */
export const coveredNow = async (page: Page): Promise<string[]> => [
  ...(await overThePanel(page)),
  ...(await underThePanel(page)),
  ...(await overAGlow(page)),
  ...(await cardScrolls(page)),
];

/**
 * With the coach put away by OK, what of the open card cannot be tapped (History, Full rules, both of which every card
 * has here) and whether the "Coach" tab can be; then opens the coach again. OK may bring the next words at once, so it
 * is pressed until the panel folds.
 */
export async function coveredAfterOk(page: Page): Promise<string[]> {
  const coach = page.locator(".tutorial-coach");
  for (let i = 0; i < 4 && (await coach.getAttribute("data-folded")) !== "true"; i++) {
    await coach.getByRole("button", { name: "OK", exact: true }).dispatchEvent("click");
    await settled(page);
  }
  const hidden = await page.evaluate(() => {
    if (document.querySelector('.tutorial-coach[data-folded="true"]') === null) return ["OK never folds the coach"];
    const summaries = [...document.querySelectorAll<HTMLElement>(".game-lifted:not([hidden]) summary")];
    const wanted = [...summaries, document.querySelector<HTMLElement>(".tutorial-coach-tab")!];
    const tappable = (el: HTMLElement): boolean => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && el.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2));
    };
    const lost = wanted.filter((el) => !tappable(el)).map((el) => `cannot be tapped: ${el.textContent ?? ""}`);
    return summaries.length < 2 ? [...lost, "the open card has no History and Full rules"] : lost;
  });
  const tab = coach.getByRole("button", { name: "Coach", exact: true });
  if (await tab.isVisible()) await tab.dispatchEvent("click");
  await settled(page);
  return hidden;
}
