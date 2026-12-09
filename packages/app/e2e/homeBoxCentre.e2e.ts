// The home boxes sit on the end of their links (#880 follow-up): the box's centre is the point the dashed links start
// from, on a phone, a laptop and a 2560x1440 monitor (where --ui-px is not 1px), on the whole map and zoomed in deep.
import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { QHD_MONITOR } from "./sizes.ts";
import { startOnWholeMap, zoomDeep } from "./deepZoom.ts";

test.use({ deviceScaleFactor: 2 });

/** For each side, how far (screen px) the box's centre is from where its links start. */
const offsets = (area: Locator): Promise<{ side: string; dx: number; dy: number }[]> =>
  area.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>(".dm-home")].map((box) => {
      const side = box.dataset["home"]!;
      const link = root.querySelector<SVGLineElement>(`.dm-home-link[data-home="${side}"]`)!;
      const m = link.getScreenCTM()!;
      const end = new DOMPoint(link.x1.baseVal.value, link.y1.baseVal.value).matrixTransform(m);
      const b = box.getBoundingClientRect();
      return { side, dx: b.left + b.width / 2 - end.x, dy: b.top + b.height / 2 - end.y };
    }),
  );

const sizes = [{ width: 844, height: 390 }, { width: 1280, height: 800 }, QHD_MONITOR];

for (const size of sizes) {
  test(`at ${size.width}x${size.height} each home box is centred on the end of its links, whole map and zoomed in`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const area = await startOnWholeMap(page);
    const check = async (): Promise<void> => {
      const found = await offsets(area);
      expect(found.map((f) => f.side).sort((a, b) => a.localeCompare(b))).toEqual(["lio", "sae"]);
      for (const f of found) {
        expect(Math.abs(f.dx), `${f.side} across`).toBeLessThan(1);
        expect(Math.abs(f.dy), `${f.side} down`).toBeLessThan(1);
      }
    };
    await check();
    await zoomDeep(page, area);
    await check();
  });
}
