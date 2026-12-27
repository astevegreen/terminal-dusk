// Where the testers' game is served, with the harness's read of the game on (src/vsAi/playtestProbe.ts):
//  - free: the built app, as players get it (builtApp.ts), from its home page, as a guest who owns nothing. Every
//    game against the AI is there to pick (owner, 27 Dec 2026).
//  - full: the same games for an owner of the Full Game, on the dev server's owner page (e2e/owner/), never built.
//  - purchase: the dev server's buyer page (e2e/buyer/), signed in and owning nothing. The pay page returns to the
//    site's own home, so here that address leads back to the buyer page, with its query (`?purchase=done`).
//  - online: the built app too, set to play against the computer's own server stack (accounts.ts signs the tester in).
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import type { Plugin } from "vite";
import { serveBuiltApp } from "../builtApp.ts";
import { OWNER_PAGE } from "../start.ts";
import type { GameKind } from "./games.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const PLAYTEST_DEFINE = { "import.meta.env.VITE_PLAYTEST": '"1"' };

const BUYER_PAGE = "/e2e/buyer/index.html";
/** The pay page needs a token to open; this one is made up, and only the stand-in checkout ever sees it. */
const PAY_DEFINE = {
  "import.meta.env.VITE_PADDLE_CLIENT_TOKEN": '"playtest-stand-in"',
  "import.meta.env.VITE_PADDLE_ENV": '"sandbox"',
};
const homeIsBuyerPage: Plugin = {
  name: "playtest-buyer-home",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const { pathname, search } = new URL(request.url ?? "/", "http://localhost");
      if (pathname !== "/") return next();
      response.writeHead(302, { Location: `${BUYER_PAGE}${search}` }).end();
    });
  },
};

/** Serves the game; `url` is the page the tester starts on. The online game needs the `stack` it plays against. */
export async function serveGame(
  game: GameKind,
  stack?: { url: string; anonKey: string },
): Promise<{ url: string; stop: () => Promise<void> }> {
  if (game === "free") {
    const app = await serveBuiltApp({ playtest: true });
    return { url: app.url, stop: app.stop };
  }
  if (game === "online") {
    if (!stack) throw new Error("the online game needs the local server stack");
    const { url, anonKey } = stack;
    const app = await serveBuiltApp({ playtest: true, online: { url, anonKey } });
    return { url: app.url, stop: app.stop };
  }
  const purchase = game === "purchase";
  const server = await createServer({
    root,
    logLevel: "error",
    define: purchase ? { ...PLAYTEST_DEFINE, ...PAY_DEFINE } : PLAYTEST_DEFINE,
    plugins: purchase ? [homeIsBuyerPage] : [],
    server: { port: 0, open: false },
  });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) {
    await server.close();
    throw new Error("the dev server has no address");
  }
  return { url: new URL(purchase ? BUYER_PAGE : OWNER_PAGE, base).href, stop: () => server.close() };
}
