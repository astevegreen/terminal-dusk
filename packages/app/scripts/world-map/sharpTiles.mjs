// `pnpm map:build`'s sharp picture (#878): the Blue Marble picture cut to the crop and into a 4 by 2 grid of WebP
// tiles at up to 3 pixels to the map unit, so the zoomed-in map (SharpTiles.tsx) never shows it more than about 1.5
// times larger than its pixels. The tiles are made by the Chromium Playwright brings, as the first picture is.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

export const COLS = 4;
export const ROWS = 2;
/** The most pixels to a map unit the tiles use: 3 shows 4.5 device pixels to the unit at 1.5 times. */
const WANT_PER_UNIT = 3;
export const MAX_TILE_BYTES = 400 * 1024;
/** The sources, sharpest first: NASA's 21600 by 10800 picture, then the 5400 by 2700 one the first picture uses. */
export const SOURCES = ["world.topo.bathy.200407.3x21600x10800.jpg", "world.topo.bathy.200407.3x5400x2700.jpg"];

/** The sharpest source in `dir`. */
export function sharpestSource(dir) {
  const name = SOURCES.find((n) => existsSync(join(dir, n)));
  if (name === undefined) throw new Error(`Save ${SOURCES.at(-1)} in ${dir} (see world/SOURCES.md).`);
  return name;
}

/** Writes sharp/blueMarble-<col>-<row>.webp for the crop; returns each tile's size in pixels and the source used. */
export async function buildTiles(dir, crop, world) {
  const source = sharpestSource(dir);
  const jpeg = readFileSync(join(dir, source)).toString("base64");
  const out = join(world, "sharp");
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) rmSync(join(out, f));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const tiles = await page.evaluate(
      async ({ jpeg, crop, cols, rows, want, max }) => {
        const img = new Image();
        img.src = `data:image/jpeg;base64,${jpeg}`;
        await img.decode();
        const px = img.naturalWidth / 360; // source pixels to the degree
        const perUnit = Math.min(want, px / crop.unitsPerDegree); // never more than the source has
        const unitsW = (crop.east - crop.west) * crop.unitsPerDegree;
        const unitsH = (crop.north - crop.south) * crop.unitsPerDegree;
        const result = [];
        for (let row = 0; row < rows; row++)
          for (let col = 0; col < cols; col++) {
            const x0 = Math.round((col * unitsW) / cols);
            const x1 = Math.round(((col + 1) * unitsW) / cols);
            const y0 = Math.round((row * unitsH) / rows);
            const y1 = Math.round(((row + 1) * unitsH) / rows);
            const canvas = document.createElement("canvas");
            canvas.width = Math.round((x1 - x0) * perUnit);
            canvas.height = Math.round((y1 - y0) * perUnit);
            const g = canvas.getContext("2d");
            g.imageSmoothingQuality = "high";
            // Source pixels of this tile: from the crop's west and north edge, `px` to the degree.
            const sx = (crop.west + 180) * px + (x0 / crop.unitsPerDegree) * px;
            const sy = (90 - crop.north) * px + (y0 / crop.unitsPerDegree) * px;
            const sw = ((x1 - x0) / crop.unitsPerDegree) * px;
            const sh = ((y1 - y0) / crop.unitsPerDegree) * px;
            g.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
            let data = null;
            for (let q = 85; q >= 50 && data === null; q -= 5) {
              const url = canvas.toDataURL("image/webp", q / 100);
              if ((url.length - url.indexOf(",") - 1) * 0.75 <= max) data = url;
            }
            result.push({ col, row, w: canvas.width, h: canvas.height, data });
          }
        return result;
      },
      { jpeg, crop, cols: COLS, rows: ROWS, want: WANT_PER_UNIT, max: MAX_TILE_BYTES },
    );
    for (const t of tiles) {
      if (t.data === null) throw new Error(`Tile ${t.col}-${t.row} does not fit in ${MAX_TILE_BYTES} bytes.`);
      const bytes = Buffer.from(t.data.slice(t.data.indexOf(",") + 1), "base64");
      writeFileSync(join(out, `blueMarble-${t.col}-${t.row}.webp`), bytes);
    }
    return { source, sizes: tiles.map((t) => `${t.w}x${t.h}`) };
  } finally {
    await browser.close();
  }
}
