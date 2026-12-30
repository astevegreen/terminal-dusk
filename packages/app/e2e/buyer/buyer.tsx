// The test page behind the web purchase tests (#685): the real app, started as main.tsx starts it on the web, for a
// player who is already signed in and owns nothing yet. Supabase is a stand-in (shop.ts): it sells the game on this
// server's own pay page and takes one gift code, every other request fails, and nothing reaches the network. The AI
// playtest harness's purchase game (#1238) opens it too.
import { mountApp } from "../../src/appRoot.tsx";
import { SESSION_KEY } from "../../src/online/signIn.ts";
import { realTimers } from "../../src/online/timers.ts";
import { memoryStore, webStore } from "../../src/platform/storage.ts";
import { webPlatformPurchases } from "../../src/platform/webPlatformPurchases.ts";
import { shopFetch } from "./shop.ts";

const fetchStandIn = shopFetch({ store: sessionStorage, now: () => Date.now(), origin: globalThis.location.origin });

const store = memoryStore();
// A session that has not expired in this test run, so no token refresh is asked for.
await store.set(
  SESSION_KEY,
  JSON.stringify({
    accessToken: "test-access",
    refreshToken: "test-refresh",
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    userId: "00000000-0000-4000-8000-000000000685",
  }),
);
mountApp(
  { sounds: [] },
  {
    auth: { url: "https://buyer.test.invalid", anonKey: "test-anon-key", fetch: fetchStandIn },
    store,
    platform: "web",
    copy: () => {},
    purchases: webPlatformPurchases(globalThis, realTimers, {
      // Kept through the trip to the pay page and a reload, as the browser's store is.
      store: webStore(sessionStorage),
      now: () => Date.now(),
    }),
  },
);
