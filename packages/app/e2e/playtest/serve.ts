// Where the testers' game is served, with the harness's read of the game on (src/vsAi/playtestProbe.ts):
//  - free: the built app, as players get it (builtApp.ts), from its home page. A guest's game against the AI is the
//    free game, The Thaw (Era 1, 3 turns).
//  - full: the full 10-turn game needs an owner, so it opens the dev server's owner page (e2e/owner/), which is never
//    built.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { serveBuiltApp } from "../builtApp.ts";
import { OWNER_PAGE } from "../start.ts";

export type GameKind = "free" | "full";
export const GAMES: readonly GameKind[] = ["free", "full"];

const root = fileURLToPath(new URL("../..", import.meta.url));
const PLAYTEST_DEFINE = { "import.meta.env.VITE_PLAYTEST": '"1"' };

/** Serves the game; `url` is the page the tester starts on. */
export async function serveGame(game: GameKind): Promise<{ url: string; stop: () => Promise<void> }> {
  if (game === "free") {
    const app = await serveBuiltApp({ playtest: true });
    return { url: app.url, stop: app.stop };
  }
  const server = await createServer({
    root,
    logLevel: "error",
    define: PLAYTEST_DEFINE,
    server: { port: 0, open: false },
  });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) {
    await server.close();
    throw new Error("the dev server has no address");
  }
  return { url: new URL(OWNER_PAGE, base).href, stop: () => server.close() };
}
