// Bundles each Edge Function (supabase/functions/<name>/index.ts) and the engine, content, host and src/ files it
// imports into one file, supabase/functions/<name>/bundle.js (git-ignored), which config.toml serves as the
// function's entrypoint. The Supabase CLI mounts into the runtime container every file a function imports, one
// by one, and on Windows that command line outgrew the 32,767-character limit (#1062); a bundle mounts one file.
//   node scripts/bundle-functions.mjs        (pnpm install runs it; `pnpm stack:start` runs it before the stack)
// A function's index.ts no longer runs without this bundle, so build it before serving or deploying one.
// Only packages stay as imports: the npm: ones and the two in each function's deno.json import map.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";

const FUNCTIONS = fileURLToPath(new URL("../supabase/functions/", import.meta.url));
const EXTERNAL = [/^npm:/, /^node:/, /^@supabase\/supabase-js$/, /^zod(\/|$)/];

/**
 * Bundles every function. Writes `<outDir>/<name>/bundle.js` (the functions folder by default) and returns
 * { name: code } for each.
 */
export async function bundleFunctions({ outDir = FUNCTIONS } = {}) {
  const names = readdirSync(FUNCTIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const bundleOne = async (name) => {
    const build = await rolldown({
      input: join(FUNCTIONS, name, "index.ts"),
      external: EXTERNAL,
      platform: "neutral",
      logLevel: "warn",
    });
    const { output } = await build.generate({ format: "esm" });
    await build.close();
    const code = output.map((chunk) => chunk.code).join("\n");
    mkdirSync(join(outDir, name), { recursive: true });
    writeFileSync(join(outDir, name, "bundle.js"), code);
    return [name, code];
  };
  const out = Object.fromEntries(await Promise.all(names.map(bundleOne)));
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const done = await bundleFunctions();
  console.log(`bundle-functions: bundled ${Object.keys(done).length} Edge Functions.`);
}
