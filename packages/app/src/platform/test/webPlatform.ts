// The web Platform's purchases as main.tsx makes them (#685), over the real sign-in and entitlement sessions and a fake
// Supabase, for a player already signed in. What they do to the browser is recorded, never done.
import { createEntitlementSession } from "../../entitlements/session.ts";
import { fakeEntitlements } from "../../entitlements/test/fakeEntitlements.ts";
import { SESSION_KEY, createSignIn } from "../../online/signIn.ts";
import { START, STORED } from "../../online/test/signInRig.ts";
import { fakeTimers, settle } from "../../transport/test/remoteGame.ts";
import { memoryStore } from "../storage.ts";
import type { KeyValueStore } from "../storage.ts";
import { webPlatformPurchases } from "../webPlatformPurchases.ts";

/** One opening of the app; `memory` is where it remembers a payment, the same for a reload or a second tab. */
export async function platform(href: string, memory: KeyValueStore = memoryStore()) {
  const replaced: string[] = [];
  const assigned: string[] = [];
  const clock = { now: START };
  const timers = fakeTimers();
  const factory = webPlatformPurchases(
    {
      location: {
        href,
        origin: new URL(href).origin,
        assign: (url) => {
          assigned.push(String(url));
        },
      },
      history: {
        state: null,
        replaceState: (_state, _title, url) => {
          replaced.push(String(url));
        },
      },
    },
    timers,
    { store: memory, now: () => clock.now },
  );
  const fake = fakeEntitlements({ [STORED.refreshToken]: STORED.userId });
  const store = memoryStore();
  await store.set(SESSION_KEY, JSON.stringify(STORED));
  const endpoint = { url: "https://fake.supabase.test", anonKey: "fake-anon-key", fetch: fake.fetch };
  const signIn = createSignIn({ auth: endpoint, store, now: () => clock.now });
  const entitlements = createEntitlementSession({ endpoint, signIn });
  entitlements.start();
  await settle();
  const made = factory({ endpoint, accessToken: () => signIn.accessToken(), entitlements, signIn });
  return { made, fake, replaced, assigned, timers, clock, signIn, entitlements };
}
