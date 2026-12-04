// Guards the world map's picture files, which `pnpm map:build` made (L3, #479; #878): src/game/map/world/blueMarble.webp,
// the first picture, a WebP within its 500 KB budget so the map loads quickly on a phone; and the sharp tiles in
// world/sharp/, a 4 by 2 grid of WebPs that load only for a zoomed-in map, each within 400 KB and 2,560 KB together.
// It reads the files with Node, as server.test.ts does, so it sits in e2e/; Vitest still runs it with the unit tests.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const picture = readFileSync(new URL("../src/game/map/world/blueMarble.webp", import.meta.url));
const sharpFolder = new URL("../src/game/map/world/sharp/", import.meta.url);
const tiles = readdirSync(sharpFolder)
  .sort()
  .map((name) => ({ name, bytes: readFileSync(new URL(name, sharpFolder)) }));

/** A WebP's pixel size, from its VP8 (lossy), VP8L (lossless) or VP8X (extended) header. */
function webpSize(b: Buffer): { w: number; h: number } {
  const kind = b.subarray(12, 16).toString("latin1");
  if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8X") return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  const bits = b.readUInt32LE(21);
  return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
}

describe("the world picture", () => {
  it("is a WebP file", () => {
    expect(picture.subarray(0, 4).toString("latin1")).toBe("RIFF");
    expect(picture.subarray(8, 12).toString("latin1")).toBe("WEBP");
  });

  it("is within its 500 KB budget", () => {
    expect(picture.length).toBeLessThanOrEqual(500 * 1024);
  });
});

describe("the sharp picture's tiles", () => {
  it("are 8 WebP files, one for each cell of a 4 by 2 grid", () => {
    const wanted = [0, 1].flatMap((row) => [0, 1, 2, 3].map((col) => `blueMarble-${col}-${row}.webp`)).sort();
    expect(tiles.map((t) => t.name)).toEqual(wanted);
    for (const t of tiles) {
      expect(t.bytes.subarray(0, 4).toString("latin1"), t.name).toBe("RIFF");
      expect(t.bytes.subarray(8, 12).toString("latin1"), t.name).toBe("WEBP");
    }
  });

  it("have their own budget: 400 KB each and 2,560 KB together, apart from the first load", () => {
    for (const t of tiles) expect(t.bytes.length, t.name).toBeLessThanOrEqual(400 * 1024);
    expect(tiles.reduce((sum, t) => sum + t.bytes.length, 0)).toBeLessThanOrEqual(2560 * 1024);
  });

  it("are sharper than the first picture, and each under 2048 px so phones can decode it", () => {
    const firstPerUnit = webpSize(picture).w / 1960;
    const across = tiles.filter((t) => t.name.endsWith("-0.webp")).reduce((sum, t) => sum + webpSize(t.bytes).w, 0);
    expect(across / 1960).toBeGreaterThan(firstPerUnit * 1.4);
    for (const t of tiles) expect(Math.max(webpSize(t.bytes).w, webpSize(t.bytes).h), t.name).toBeLessThanOrEqual(2048);
  });
});
