// The saved game against the AI stays on the device (vsAi/savedGame.ts, Tier 4 hidden information). It keeps the game's
// seed, as the host on this device already holds it (Decision 3), so nothing else in the app may read it or the seed:
// only the save itself, the session that writes it, the Continue screen and the side picker's page that read it name the
// save, and only the
// local game session names the seed. A new reader (a share, an upload, a log) fails here until it is looked at.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = fileURLToPath(new URL("../src", import.meta.url));

/** Every non-test source file of the app, as a path under src with forward slashes, with its text. */
const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter(
    (file) =>
      /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.startsWith("test/") && !file.includes("/test/"),
  )
  .map((file) => ({ file, text: readFileSync(path.join(src, file), "utf8") }));

const naming = (pattern: RegExp): string[] =>
  sources
    .filter(({ text }) => pattern.test(text))
    .map(({ file }) => file)
    .sort();

describe("the saved game against the AI stays on the device", () => {
  it("only the save, its writer, the Continue screen and the side picker's page read, write or clear it", () => {
    expect(naming(/\b(readAiGames?|saveAiGame|clearAiGame|savedAiGameKey)\b|vsAi\.savedGame/)).toEqual([
      "home/ContinueScreen.tsx",
      "vsAi/savedGame.ts",
      "vsAi/sessionOptions.ts",
      "vsAi/sidePage.tsx",
    ]);
  });

  it("the side picker's page only reads it, to ask before a new game replaces it", () => {
    expect(sources.find((s) => s.file === "vsAi/sidePage.tsx")!.text).not.toMatch(/saveAiGame|clearAiGame|gameSeed/);
  });

  it("only the save, its writer and the local game sessions name the game seed", () => {
    expect(naming(/\bgameSeed\b/)).toEqual([
      "tutorial/tutorialSession.ts",
      "vsAi/savedGame.ts",
      "vsAi/session.ts",
      "vsAi/sessionOptions.ts",
    ]);
  });

  it("none of those files sends anything over the network", () => {
    const files = [
      "vsAi/savedGame.ts",
      "vsAi/placeOfNewGame.ts",
      "vsAi/session.ts",
      "vsAi/sessionOptions.ts",
      "tutorial/tutorialSession.ts",
      "vsAi/sidePage.tsx",
    ];
    for (const file of files) {
      const text = sources.find((s) => s.file === file)!.text;
      expect(text, file).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|supabase|console\./i);
    }
  });
});
