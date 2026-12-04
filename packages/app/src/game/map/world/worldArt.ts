// The real-geography map's artwork (L3, #479), made by `pnpm map:build` from the sources in SOURCES.md: the Blue
// Marble picture, and each game country's shape and the land borders, in the map's units. Presentation only, keyed
// by country (docs/architecture.md, Decision 4): nothing here is in the game's state.
import type { WorldArt } from "../layout.ts";
import { TILE_COLS, TILE_ROWS } from "../sharpTiles.ts";
// Built into the page (`?inline`), so the map has its picture offline, as in the tutorial (#642).
import picture from "./blueMarble.webp?inline";
import drawn from "./worldArt.json" with { type: "json" };

// The sharper picture's tiles (#878), bundled files: SharpTiles loads them only for a zoomed-in view.
const files = import.meta.glob<string>("./sharp/blueMarble-*-*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const tiles: string[] = [];
for (const [path, url] of Object.entries(files)) {
  const [, col, row] = /blueMarble-(\d+)-(\d+)\.webp$/.exec(path) ?? [];
  if (col !== undefined && row !== undefined && Number(col) < TILE_COLS && Number(row) < TILE_ROWS)
    tiles[Number(row) * TILE_COLS + Number(col)] = url;
}

export const WORLD_ART: WorldArt = {
  picture,
  credit: "Blue Marble imagery: NASA Earth Observatory",
  shapes: drawn.shapes,
  borders: drawn.borders,
  ...(tiles.length === TILE_COLS * TILE_ROWS && tiles.every((t) => t !== undefined) ? { tiles } : {}),
};
