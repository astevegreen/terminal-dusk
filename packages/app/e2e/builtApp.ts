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
 */
export async function serveBuiltApp(
  options: { playtest?: boolean } = {},
): Promise<{ url: string; stop: () => Promise<void> }> {
  // Each Playwright worker builds its own copy, so two projects running at once never share a folder.
  const outDir = mkdtempSync(join(tmpdir(), "td-built-app-"));
  // A dev server started earlier in this process leaves NODE_ENV at "development", and Vite would then build the
  // developer's app, Test mode and all.
  const { NODE_ENV } = process.env;
  process.env["NODE_ENV"] = "production";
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
    if (NODE_ENV === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = NODE_ENV;
  }
}

function discard(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  } catch {
    // Windows may still hold a file open: a folder left behind never fails a test.
  }
}
