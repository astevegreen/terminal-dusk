// The built app, served for one test file (not a test file: only *.e2e.ts files are tests). The other smoke tests use
// the dev server (server.ts), which serves their test pages; only a build carries the AI's worker inside the page
// (src/vsAi/workerAi.ts), so a test that goes offline needs this one (#642).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, preview } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * Builds the app into a folder of its own and serves it on a free port; `stop` ends the server and removes the folder.
 * With `playtest`, the build is the AI playtest harness's (e2e/playtest/): it reads the game through
 * `window.__tdPlaytest` (src/vsAi/playtestProbe.ts). Never by default: a release build has no such read.
 * With `online`, the build plays online against that server; without it, as the environment says (nowhere, by default).
 */
export async function serveBuiltApp(
  options: { playtest?: boolean; online?: { url: string; anonKey: string } } = {},
): Promise<{ url: string; stop: () => Promise<void> }> {
  // Each Playwright worker builds its own copy, so two projects running at once never share a folder.
  const outDir = mkdtempSync(join(tmpdir(), "td-built-app-"));
  // Vite reads these at the build and again when the server starts, so they are set for both and then put back:
  //  - NODE_ENV, which a dev server started earlier in this process leaves at "development": Vite would then build the
  //    developer's app, Test mode and all;
  //  - the app's online settings, which the security headers (vite.config.ts) follow too.
  const { NODE_ENV, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = process.env;
  process.env["NODE_ENV"] = "production";
  if (options.online)
    Object.assign(process.env, {
      VITE_SUPABASE_URL: options.online.url,
      VITE_SUPABASE_ANON_KEY: options.online.anonKey,
    });
  try {
    const define = options.playtest ? { "import.meta.env.VITE_PLAYTEST": '"1"' } : undefined;
    await build({ root, logLevel: "error", build: { outDir, emptyOutDir: true }, ...(define ? { define } : {}) });
    const server = await preview({ root, logLevel: "error", build: { outDir }, preview: { port: 0, open: false } });
    const url = server.resolvedUrls?.local[0];
    if (!url) {
      await server.close();
      throw new Error("the built app's server has no address");
    }
    return {
      url,
      stop: async () => {
        await server.close();
        discard(outDir);
      },
    };
  } catch (error) {
    // A build or server that failed leaves no folder behind either.
    discard(outDir);
    throw error;
  } finally {
    restoreEnv({ NODE_ENV, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY });
  }
}

function restoreEnv(before: Record<string, string | undefined>): void {
  for (const [name, value] of Object.entries(before)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

function discard(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  } catch {
    // Windows may still hold a file open: a folder left behind never fails a test.
  }
}
