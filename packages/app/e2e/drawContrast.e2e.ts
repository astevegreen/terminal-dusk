// The draw beside a country a move acts on ("LIO 5 v SAE 2") reads on its box in every era's theme: 4.5:1, from the
// colours the browser computes. It was white on near-white (playtest round 5). On the influence page, with the chip put on
// a marker as Marker.tsx writes it, as in badgeBeat.e2e.ts; with SHOTS_DIR set, a picture of each is saved.
import { expect, test } from "@playwright/test";
import { zoomDeep } from "./deepZoom.ts";
import { ratio } from "./contrastList.ts";
import { over, parseColour } from "./cssReader.ts";

test("a realignment's draw reads on its box in every era's theme, zoomed in too", async ({ page }) => {
  await page.goto("/e2e/influence/index.html");
  const area = page.getByTestId("map-area");
  await expect(area).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await zoomDeep(page, area);
  for (const theme of ["terminal", "newsDesk", "dashboard"]) {
    const seen = await page.evaluate((name) => {
      for (const part of document.querySelectorAll<HTMLElement>("[data-theme]")) part.dataset["theme"] = name;
      const view = document.querySelector(".dm-view")!.getBoundingClientRect();
      const middle = (el: Element): number => {
        const r = el.getBoundingClientRect();
        return Math.hypot(r.x - view.x - view.width / 2, r.y - view.y - view.height / 2);
      };
      const marker = [...document.querySelectorAll(".dm-marker")].sort((a, b) => middle(a) - middle(b))[0]!;
      document.querySelector(".dm-draw")?.remove();
      const chip = document.createElement("span");
      chip.className = "dm-draw";
      chip.textContent = "LIO 5 v SAE 2";
      marker.append(chip);
      const { color, backgroundColor } = getComputedStyle(chip);
      return { color, backgroundColor };
    }, theme);
    const dir = process.env["SHOTS_DIR"];
    if (dir !== undefined) await page.screenshot({ path: `${dir}/draw-${theme}-${page.viewportSize()!.width}.png` });
    const [text, box] = [parseColour(seen.color)!, parseColour(seen.backgroundColor)!];
    // The box may let the picture through a little: over its darkest and its brightest.
    for (const under of [0, 255]) {
      const backing = over(box, { r: under, g: under, b: under, a: 1 });
      expect(ratio(text, backing), `${theme}: ${seen.color} on ${seen.backgroundColor}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
