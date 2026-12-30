// What the first page load carries (#1031): everything main.tsx reaches by a static import. The screens a player does
// not need to see the home screen are fetched when opened (src/lazyScreens.tsx), and the cards, the rules and the
// tutorial come with the games (src/appGames.ts), so none of them may be reached by a static import from the entry.
// A static import of any of them puts it back into the first file, which this test names.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const ENTRY = join(src, "main.tsx");

/** The text without its `/* ... *\/` blocks and whole-line `//` comments, which may hold a ";" or the word "import". */
function withoutComments(text: string): string {
  let rest = text;
  for (let open = rest.indexOf("/*"); open >= 0; open = rest.indexOf("/*")) {
    const close = rest.indexOf("*/", open + 2);
    rest = rest.slice(0, open) + (close < 0 ? "" : rest.slice(close + 2));
  }
  return rest
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
}

/** The value imports of a file: `import x from "y"`, `import "y"` and `export ... from "y"`, never `import type`. */
function staticImports(file: string): string[] {
  const text = withoutComments(readFileSync(file, "utf8"));
  const found: string[] = [];
  for (const part of text.split(";")) {
    const statement = part.trim();
    if (!/^(import|export)\s/.test(statement) || /^(import|export)\s+type\s/.test(statement)) continue;
    const from = /\sfrom\s+["']([^"']+)["']$/.exec(statement) ?? /^import\s+["']([^"']+)["']$/.exec(statement);
    if (from?.[1] !== undefined) found.push(from[1]);
  }
  return found;
}

/** Every source file the entry reaches by static imports, and every package specifier those files import. */
function firstLoad(): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [ENTRY];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (files.has(file)) continue;
    files.add(file);
    for (const specifier of staticImports(file)) {
      if (specifier.startsWith("virtual:")) continue;
      if (!specifier.startsWith(".")) {
        packages.add(specifier);
        continue;
      }
      const target = resolve(dirname(file), specifier);
      if (/\.(tsx?)$/.test(target) && existsSync(target)) queue.push(target);
    }
  }
  return { files, packages };
}

const { files, packages } = firstLoad();
const first = [...files].map((file) => relative(src, file).replaceAll("\\", "/"));

describe("the first page load (#1031)", () => {
  it("reaches the home screen from the entry, so this test follows the real imports", () => {
    expect(first).toContain("home/HomeScreen.tsx");
    expect(first).toContain("lazyScreens.tsx");
  });

  it.each([
    "codex/CodexScreen.tsx",
    "online/OnlineScreen.tsx",
    "online/replays/ReplaysScreen.tsx",
    "online/watch/WatchScreen.tsx",
    "replay/FileReplayRoute.tsx",
    "replay/replayFile.ts",
    "settings/SettingsScreen.tsx",
    "testMode/TestModeScreen.tsx",
    "tutorial/TutorialScreen.tsx",
    "vsAi/VsAiScreen.tsx",
    "game/GameScreen.tsx",
    "watchRoute.tsx",
    "appGames.ts",
    "testMode/fixture.ts",
    "transport/localMatch.ts",
  ])("does not carry %s: it is fetched when it is first needed", (file) => {
    expect(first).not.toContain(file);
  });

  it.each([
    "@terminal-dusk/host",
    "@terminal-dusk/host/first-deck",
    "@terminal-dusk/host/card-details",
    "@terminal-dusk/content",
    "@terminal-dusk/content/first-deck",
    "@terminal-dusk/ai",
  ])("does not import %s, which holds the cards, the rules or the engine", (specifier) => {
    expect(packages.has(specifier)).toBe(false);
  });
});
