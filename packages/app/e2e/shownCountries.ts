// What the region header's region shows of its countries (not a test file): for the header's own test and for the
// zooms that pan the map after framing a region (footRoom.e2e.ts, #1106).
import type { Page } from "@playwright/test";

/**
 * The countries of the region the header names, as drawn (plaque or badge): how many there are, and which of them
 * share screen area with the header or one of its arrows, or reach past the map area. A neighbouring region's
 * countries may pass behind the header, as the map runs on under every bar (Decision (architect) on #773).
 */
export async function shownCountries(page: Page): Promise<{ drawn: number; under: string[]; outside: string[] }> {
  const shown = page.getByRole("navigation", { name: "Region shown" }).locator("[data-current] strong");
  const region = (await shown.textContent())!;
  return page.evaluate((name) => {
    const parts = [...document.querySelectorAll(".dm-header, .dm-step")].map((el) => el.getBoundingClientRect());
    const area = document.querySelector(".dm-view")!.getBoundingClientRect();
    const mine = [...document.querySelectorAll<HTMLElement>(".dm-marker")]
      .filter((marker) => marker.querySelector(".dm-sr")!.textContent!.includes(`: ${name}, LIO `))
      .flatMap((marker) =>
        [...marker.querySelectorAll(".dm-plaque, .dm-badge")]
          .map((el) => ({ id: marker.dataset["country"]!, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0),
      );
    const meets = (r: DOMRect, p: DOMRect) =>
      r.left < p.right && p.left < r.right && r.top < p.bottom && p.top < r.bottom;
    return {
      drawn: mine.length,
      under: mine.filter(({ r }) => parts.some((p) => meets(r, p))).map(({ id }) => id),
      outside: mine
        .filter(({ r }) => r.left < area.left || r.top < area.top || r.right > area.right || r.bottom > area.bottom)
        .map(({ id }) => id),
    };
  }, region);
}
