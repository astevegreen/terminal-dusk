// The per-turn card is the "lead card" (#1098). "The opening" is only the bid and placings before turn 1, so no text a
// player reads, and no design page, calls a turn's first card an "opening card" or "opening pick".
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const OLD_NAME = /opening[\s-]+(card|pick)/i;

function filesUnder(dir: string, keep: (path: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : filesUnder(path, keep);
    return keep(path) ? [path] : [];
  });
}

const isTest = (path: string) => /\.(test|e2e)\.tsx?$/.test(path);

describe("the per-turn card's name", () => {
  const playerText = [
    ...filesUnder(join(ROOT, "packages/app/src"), (p) => /\.(tsx?|css)$/.test(p) && !isTest(p)),
    join(ROOT, "packages/content/tutorial/first-game.json"),
    // The era-opening cards are another thing (a card that starts an era), so the card pages keep that name.
    ...filesUnder(join(ROOT, "docs/design"), (p) => p.endsWith(".md") && !p.includes("cards")),
  ];

  it("reads the files it checks", () => {
    expect(playerText.length).toBeGreaterThan(50);
  });

  it.each(playerText)("%s does not call a turn's first card an opening card or opening pick", (path) => {
    const hit = OLD_NAME.exec(readFileSync(path, "utf8"));
    expect(hit?.[0]).toBeUndefined();
  });
});
