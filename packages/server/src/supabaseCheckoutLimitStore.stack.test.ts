// SupabaseCheckoutLimitStore.claim against the real claim_checkout function on the local Supabase stack (#801): a
// player may claim up to the limit, and the next claim in the window is refused. The table has no link to auth.users,
// so made-up player ids need no test users. Without a running local stack, one test says so and how to start it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";
import { CHECKOUT_LIMIT, CHECKOUT_WINDOW_MS } from "./checkoutLimitStore.ts";
import { client, freshId } from "./migrations/localStack.ts";
import { SupabaseCheckoutLimitStore } from "./supabaseCheckoutLimitStore.ts";
import { onLocalStack } from "./test/stack.ts";

const NOW = 1_700_000_000_000;

await onLocalStack("SupabaseCheckoutLimitStore on the local Supabase stack", (keys) => {
  let service: SupabaseClient | undefined;
  const players: string[] = [];
  const db = (): SupabaseClient => {
    if (!service) throw new Error("the checkout limit stack test setup has not run yet");
    return service;
  };
  const player = (): string => {
    const id = freshId();
    players.push(id);
    return id;
  };

  beforeAll(() => {
    service = client(keys.url, keys.serviceKey);
  });

  afterAll(async () => {
    if (service && players.length > 0) await service.from("checkout_attempt").delete().in("player", players);
  });

  it("claims up to the limit, then refuses the next claim and records nothing for it", async () => {
    const store = new SupabaseCheckoutLimitStore(db());
    const buyer = player();
    const outcomes: string[] = [];
    for (let i = 0; i < CHECKOUT_LIMIT; i++) outcomes.push(await store.claim(buyer, NOW + i));
    expect(outcomes).toEqual(Array.from({ length: CHECKOUT_LIMIT }, () => "allowed"));
    expect(await store.claim(buyer, NOW + CHECKOUT_LIMIT)).toBe("limited");
    const rows = await db().from("checkout_attempt").select("player").eq("player", buyer);
    expect(rows.error).toBeNull();
    expect(rows.data).toHaveLength(CHECKOUT_LIMIT);
  }, 60_000);

  it("counts each player apart, and allows a claim again once the window has passed", async () => {
    const store = new SupabaseCheckoutLimitStore(db());
    const [buyer, other] = [player(), player()];
    for (let i = 0; i < CHECKOUT_LIMIT; i++) await store.claim(buyer!, NOW);
    expect(await store.claim(buyer!, NOW + 1)).toBe("limited");
    expect(await store.claim(other!, NOW + 1)).toBe("allowed");
    expect(await store.claim(buyer!, NOW + CHECKOUT_WINDOW_MS)).toBe("allowed");
  }, 60_000);
});
