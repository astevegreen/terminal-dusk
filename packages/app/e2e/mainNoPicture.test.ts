// The built app's first script (`main.js`, the home page's entry) holds no inlined picture (#1149, #1150). The world
// picture is its own lazy chunk; a picture small enough for Vite's inline limit, imported from the first script,
// would be turned into a `data:image/` URL and grow the first download. This builds the app into a temp folder.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
let outDir = "";

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "td-main-picture-"));
  await build({ root, logLevel: "silent", build: { outDir, emptyOutDir: true } });
}, 120_000);

afterAll(() => {
  try {
    rmSync(outDir, { recursive: true, force: true, maxRetries: 2 });
  } catch {
    // Windows may still hold a file open: a folder left behind never fails a test.
  }
});

const assets = (): string[] => readdirSync(join(outDir, "assets"));
const text = (name: string): string => readFileSync(join(outDir, "assets", name), "utf8");

it("the home page's first script holds no inlined picture", () => {
  const mains = assets().filter((name) => /^main-.*\.js$/.test(name));
  expect(mains).toHaveLength(1);
  expect(text(mains[0]!)).not.toMatch(/data:image\//);
});

it("the world picture is inlined, but only in its own chunk (so the check above can fail)", () => {
  const holders = assets().filter((name) => name.endsWith(".js") && /data:image\//.test(text(name)));
  expect(holders.length).toBeGreaterThan(0);
  expect(holders.every((name) => name.startsWith("blueMarble-"))).toBe(true);
});
