// Which countries a lasting chip in the row, or its "+N more" (#1106), lies over (not a test file): shared by chipsPlace.e2e.ts and chipsLong.e2e.ts.
import type { Page } from "@playwright/test";

/**
 * The countries on the map's view whose tap target's middle lies inside a chip's box. The map's picture goes on under
 * the status strip and the other bars, so a neighbouring region's country can lie under any of them (the picture must
 * cover the view, clampView): those are not on the view, and the chips' row on a phone is outside it.
 */
export const underChips = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const chips = [...document.querySelectorAll(".lasting-chips > li:not([data-out]) > *")].map((c) =>
      c.getBoundingClientRect(),
    );
    const view = document.querySelector(".dm-view")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>(".dm-marker")].flatMap((marker) => {
      const r = (marker.querySelector("button") ?? marker).getBoundingClientRect();
      if (r.width === 0) return [];
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      if (x < view.left || x > view.right || y < view.top || y > view.bottom) return [];
      return chips.some((c) => x > c.left && x < c.right && y > c.top && y < c.bottom)
        ? [marker.dataset["country"] ?? "?"]
        : [];
    });
  });
