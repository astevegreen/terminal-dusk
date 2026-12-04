// The pieces that open over the map or sit in it, whose size the big-screen run (bigScreenStates.e2e.ts, #879) compares
// with their 1280x800 size: they grow with the one scale (typeScale.css, --ui-px) like every other piece. Not "fixed":
// where a card opens depends on the game, so only their width and height are compared (not a test file).
import type { Page } from "@playwright/test";

export const SIZED_PIECES = {
  liftedCard: ".game-lifted",
  decisionCard: '[data-testid="asking-card"]',
  scoringCard: '[data-testid="scoring-card"]',
  scoringTotal: '[data-testid="scoring-total"]',
  panel: ".end-panel",
  detailsBox: ".dm-details-box",
  // The drawn plaque or badge, not its marker: the marker is the tap target, at least 44 px whatever is drawn.
  plaque: ".dm-plaque",
  badge: ".dm-badge",
} as const;

export type SizedBox = { x: number; y: number; width: number; height: number };

/** The boxes of the sized pieces showing now, to a tenth of a pixel; a piece not on screen is left out. */
export const sizedBoxes = (page: Page): Promise<Record<string, SizedBox>> =>
  page.evaluate((pieces) => {
    const out: Record<string, SizedBox> = {};
    const tenth = (n: number): number => Math.round(n * 10) / 10;
    for (const [name, selector] of Object.entries(pieces)) {
      const el = [...document.querySelectorAll(selector)].find((e) => e.checkVisibility({ visibilityProperty: true }));
      if (!el) continue;
      const r = el.getBoundingClientRect();
      out[name] = { x: tenth(r.x), y: tenth(r.y), width: tenth(r.width), height: tenth(r.height) };
    }
    return out;
  }, SIZED_PIECES);
