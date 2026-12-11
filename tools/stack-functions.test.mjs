// On Windows the Supabase CLI starts the Edge Function runtime with one `docker run` whose command line may not pass
// 32,767 characters, and it adds a `-v` mount for the functions folder, each function's entrypoint and import map,
// and every local file those import (#1062: `ENAMETOOLONG`, so a full `supabase start` failed). Each function is
// therefore bundled into one file (packages/server/scripts/bundle-functions.mjs) and served from it, so the mounts
// stay few however many files engine, content, host and src/ grow to. These tests fail when a function reaches
// outside its folder again. None needs Docker.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discard, makeTempDir } from "./hooks/test-helpers.mjs";
import { bundleFunctions } from "../packages/server/scripts/bundle-functions.mjs";

const SUPABASE = fileURLToPath(new URL("../packages/server/supabase/", import.meta.url));
const FUNCTIONS = path.join(SUPABASE, "functions");
const names = readdirSync(FUNCTIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const config = readFileSync(path.join(SUPABASE, "config.toml"), "utf8");

// Windows' limit is 32,767; the rest of the docker command (image, environment, flags) needs room.
const BUDGET = 24_000;
// The longest root a worktree has: `C:\Antigravity\terminal-dusk\.claude\worktrees\` and a 40-character name.
const WORST_ROOT = `C:\\Antigravity\\terminal-dusk\\.claude\\worktrees\\${"x".repeat(40)}`;

let outDir = "";
let bundles = {};
before(async () => {
  outDir = makeTempDir("td-bundles-");
  bundles = await bundleFunctions({ outDir });
});
after(() => discard(outDir));

/** The [functions.<name>] table of the config, or "" when there is none. */
function table(name) {
  const start = config.indexOf(`[functions.${name}]`);
  if (start < 0) return "";
  const rest = config.slice(start + 1);
  const next = rest.search(/^\[/m);
  return next < 0 ? rest : rest.slice(0, next);
}

describe("Edge Function mounts", () => {
  test("there are functions to check", () => {
    assert.ok(names.length > 10);
  });

  for (const name of names) {
    test(`${name} is served from its one bundled file`, () => {
      assert.match(table(name), new RegExp(`entrypoint\\s*=\\s*"\\./functions/${name}/bundle\\.js"`));
    });

    test(`${name}'s bundle imports nothing but packages`, () => {
      const code = bundles[name] ?? "";
      assert.ok(code.length > 0);
      const specifiers = [...code.matchAll(/(?:from|import)[\s(]?["']([^"']+)["']/g)].map((m) => m[1]);
      const local = specifiers.filter((s) => s.startsWith(".") || s.startsWith("/") || s.startsWith("@terminal-dusk/"));
      assert.deepEqual(local, []);
    });

    test(`${name}'s import map names no local file`, () => {
      const map = JSON.parse(readFileSync(path.join(FUNCTIONS, name, "deno.json"), "utf8"));
      const local = Object.values(map.imports ?? {}).filter((target) => /^(\.|\/|file:)/.test(target));
      assert.deepEqual(local, []);
    });
  }

  test("the mount command line stays far under Windows' limit, in the worst-case folder", () => {
    // The functions folder, then each function's entrypoint and import map, each as `-v host:container:ro`.
    const mount = (p) => ` -v ${p}:/home/deno/${p.replaceAll("\\", "/")}:ro`;
    const root = `${WORST_ROOT}\\packages\\server\\supabase\\functions`;
    let total = mount(root).length;
    for (const name of names)
      total += mount(`${root}\\${name}\\bundle.js`).length + mount(`${root}\\${name}\\deno.json`).length;
    assert.ok(total < BUDGET, `${total} characters of mounts`);
  });
});
