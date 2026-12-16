// The phase 6 gate's end-to-end check (#689, docs/architecture.md "Phases", phase 6): buy, play a ranked game, rating
// moves, then a refund, on the server's in-memory stores. Fake time and fake Paddle messages; no payment service and
// no local stack. It fails when any piece of the chain is missing, because it uses each one: the entitlement door
// (#687), the signed Paddle messages (#683), matchmaking (#681), the resignation, Finalize's Glicko-2 ratings
// (#678, #679) and the refund. It runs here, not in a package, because it needs the server, host and engine together.
// It reaches into the server's source by relative path (the server's entry point exports none of its in-memory
// stores), which no boundary check covers: tests/ is not a package.
import { START_RATING } from "@terminal-dusk/host";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { MemoryEntitlementStore } from "../../packages/server/src/entitlementStore.ts";
import { createSeek, matchmake } from "../../packages/server/src/matchmake.ts";
import type { MatchmakeDeps } from "../../packages/server/src/matchmake.ts";
import { handlePaddleWebhook } from "../../packages/server/src/paddleWebhookHandler.ts";
import type { PaddleWebhookDeps } from "../../packages/server/src/paddleWebhookHandler.ts";
import { MemorySeekStore } from "../../packages/server/src/seekStore.ts";
import { MemoryStore } from "../../packages/server/src/store.ts";
import { submit } from "../../packages/server/src/submit.ts";
import { paid, refund, SECRET, SIGNED_AT_MS, PRICE, PRODUCT, signed } from "../../packages/server/src/test/paddle.ts";

const BUYER = "00000000-0000-4000-8000-0000000000b1";
const OPPONENT = "00000000-0000-4000-8000-0000000000b2";
const FREE = "00000000-0000-4000-8000-0000000000f1";
const T0 = 1_700_000_000_000;
const MINUTE = 60_000;
const WEB_COPY = { platform: "web", source: "paddle" };

function world() {
  const matches = new MemoryStore();
  const seeks = new MemorySeekStore(matches);
  const entitlements = new MemoryEntitlementStore();
  const known = new Set([BUYER, OPPONENT, FREE]);
  let ticket = 0;
  let match = 0;
  const paddle: PaddleWebhookDeps = {
    secret: SECRET,
    productId: PRODUCT,
    priceId: PRICE,
    now: () => SIGNED_AT_MS,
    receipts: entitlements,
    playerExists: async (id) => known.has(id),
    log: () => undefined,
  };
  const sweep: MatchmakeDeps = {
    seeks,
    entitlements,
    notify: undefined,
    matchId: () => `phase6-${++match}`,
    seed: () => "phase6-seed",
  };
  const search = (player: string, now: number) =>
    createSeek(
      { seeks, entitlements, matches, ticketId: () => `ticket-${++ticket}` },
      { player, platform: "web", preset: "normal", now },
    );
  const send = async (body: string) => (await handlePaddleWebhook(paddle, await signed(body))).status;
  const resign = (matchId: string, player: string, now: number) =>
    submit(
      {
        store: matches,
        ruleset: (id) => (id === firstDeckRuleset.id ? firstDeckRuleset : undefined),
        notify: undefined,
        archives: undefined,
      },
      { matchId, player, body: { resign: true }, now },
    );
  return { matches, seeks, entitlements, sweep, search, send, resign };
}

describe("the phase 6 gate: buy, play a ranked game, rating moves, refund", () => {
  it("walks the whole chain on in-memory stores", async () => {
    const w = world();

    // 1. A free player is refused a ranked search, and nothing is stored.
    const refused = await w.search(FREE, T0);
    expect(refused).toMatchObject({ ok: false, error: { code: "notEntitled" } });
    expect(await w.seeks.open()).toEqual([]);

    // 2. A signed Paddle "paid" message grants the web entitlement; the same message again changes nothing.
    expect(await w.entitlements.forPlayer(BUYER)).toEqual([]);
    expect(await w.send(paid({ id: "txn_buyer", customData: { player_id: BUYER } }))).toBe(200);
    expect(await w.send(paid({ id: "txn_opponent", customData: { player_id: OPPONENT } }))).toBe(200);
    expect(await w.send(paid({ id: "txn_buyer", customData: { player_id: BUYER } }))).toBe(200);
    expect(await w.entitlements.forPlayer(BUYER)).toEqual([WEB_COPY]);

    // 3. Both owners search, and one minute later the matchmaking sweep pairs them into a ranked game.
    expect((await w.search(BUYER, T0 + MINUTE)).ok).toBe(true);
    expect((await w.search(OPPONENT, T0 + MINUTE)).ok).toBe(true);
    const paired = await matchmake(w.sweep, T0 + 2 * MINUTE);
    expect(paired).toEqual([{ status: "paired", matchId: "phase6-1" }]);
    expect(await w.seeks.open()).toEqual([]);
    const started = w.matches.stored("phase6-1");
    expect(started?.record.ranked).toBe(true);
    expect(started?.record.status.kind).toBe("active");
    const { lio, sae } = started!.record.players;
    expect([lio, sae].toSorted()).toEqual([BUYER, OPPONENT].toSorted());

    // 4. The player on LIO resigns: a loss, so Finalize moves both ratings by the Glicko-2 rule in the same commit.
    const resigned = await w.resign("phase6-1", lio, T0 + 3 * MINUTE);
    expect(resigned.ok).toBe(true);
    const over = w.matches.stored("phase6-1")?.record.status;
    expect(over).toMatchObject({ kind: "over", winner: "sae" });
    const [winner, loser] = await w.matches.ratings([sae, lio]);
    expect(winner!.rating).toBeGreaterThan(START_RATING.rating);
    expect(loser!.rating).toBeLessThan(START_RATING.rating);
    expect(winner).toMatchObject({ ranked_games: 1, sae_wins: 1, lio_losses: 0 });
    expect(loser).toMatchObject({ ranked_games: 1, lio_losses: 1, sae_wins: 0 });
    const changes = w.matches.ratingChanges("phase6-1");
    expect(changes.map((c) => c.player).toSorted()).toEqual([BUYER, OPPONENT].toSorted());
    for (const change of changes) expect(change.rating_before).toBe(START_RATING.rating);

    // 5. A full refund removes the buyer's entitlement, and the buyer can no longer search.
    expect(await w.send(refund({ transactionId: "txn_buyer" }))).toBe(200);
    expect(await w.entitlements.forPlayer(BUYER)).toEqual([]);
    expect(await w.search(BUYER, T0 + 4 * MINUTE)).toMatchObject({ ok: false, error: { code: "notEntitled" } });
    expect(await w.entitlements.forPlayer(OPPONENT)).toEqual([WEB_COPY]);
  });

  it("does not rate a game nobody finished, and a second resignation changes no rating", async () => {
    const w = world();
    await w.send(paid({ id: "txn_buyer", customData: { player_id: BUYER } }));
    await w.send(paid({ id: "txn_opponent", customData: { player_id: OPPONENT } }));
    await w.search(BUYER, T0);
    await w.search(OPPONENT, T0);
    await matchmake(w.sweep, T0 + MINUTE);
    const { lio } = w.matches.stored("phase6-1")!.record.players;
    expect(await w.matches.ratings([BUYER, OPPONENT])).toEqual([]);
    await w.resign("phase6-1", lio, T0 + 2 * MINUTE);
    const after = await w.matches.ratings([BUYER, OPPONENT]);
    const again = await w.resign("phase6-1", lio, T0 + 3 * MINUTE);
    expect(again.ok).toBe(false);
    expect(await w.matches.ratings([BUYER, OPPONENT])).toEqual(after);
  });
});
