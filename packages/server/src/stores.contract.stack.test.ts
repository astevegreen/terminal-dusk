// The store contracts (test/contracts/) run against the Supabase stores on the local Supabase stack, as
// stores.contract.test.ts runs them against the in-memory stores. Without a running local stack, one test says
// so and how to start it.
import { hostArchive } from "@terminal-dusk/host";
import type { MatchConfig } from "@terminal-dusk/host";
import { afterAll, expect, it } from "vitest";
import { archiveFileName } from "./archiveStore.ts";
import { freshId } from "./migrations/localStack.ts";
import { REPLAY_BUCKET, SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { activeMatchStoreContract } from "./test/contracts/activeMatchStore.ts";
import { archiveStoreContract } from "./test/contracts/archiveStore.ts";
import { finishedMatch } from "./test/replays.ts";
import { onLocalStack, putIn, writeOf } from "./test/stack.ts";
import { deadlineStoreContract } from "./test/contracts/deadlineStore.ts";
import { entitlementChargebacksContract } from "./test/contracts/entitlementChargebacks.ts";
import { entitlementReceiptsContract } from "./test/contracts/entitlementReceipts.ts";
import { giftCodeStoreContract } from "./test/contracts/giftCodeStore.ts";
import { inviteStoreContract } from "./test/contracts/inviteStore.ts";
import { matchStoreContract } from "./test/contracts/matchStore.ts";
import { notifyStoreContract } from "./test/contracts/notifyStore.ts";
import { replayEndStoreContract } from "./test/contracts/replayEndStore.ts";
import { createdWithClock } from "./test/deadlines.ts";
import { inviteStack } from "./test/inviteStack.ts";
import { created, ruleset } from "./test/match.ts";
import { receiptRows } from "./test/receiptRows.ts";
import { SupabaseEntitlementStore } from "./supabaseEntitlementStore.ts";
import { SupabaseGiftCodeStore } from "./supabaseGiftCodeStore.ts";
import { SupabaseInviteStore } from "./supabaseInviteStore.ts";
import { SupabaseNotifyStore } from "./supabaseNotifyStore.ts";
import { SupabaseStore } from "./supabaseStore.ts";

const TIMEOUT = 60_000;

await onLocalStack("the Supabase stores keep the store contracts on the local Supabase stack", (keys) => {
  const stack = inviteStack(keys);
  const receipts = receiptRows(() => stack.service);
  /** A new game at seq 0 between test users, its id kept for clean-up. */
  const fresh = (players: MatchConfig["players"] = { lio: stack.host.id, sae: stack.joiner.id }) =>
    created(stack.matchId(), players);

  matchStoreContract(
    () => ({
      store: new SupabaseStore(stack.service),
      fresh: () => fresh(),
      putIn: (write) => putIn(stack.service, write),
      forgetRatings: async (players) => {
        await stack.service
          .from("rating")
          .delete()
          .in("player", [...players]);
        await stack.service
          .from("rating_change")
          .delete()
          .in("player", [...players]);
      },
      changesOf: async (matchId) => {
        const { data } = await stack.service
          .from("rating_change")
          .select("match_id, player, rating_before, rating_after, ranked_games, created_at")
          .eq("match_id", matchId)
          .order("player");
        return data ?? [];
      },
    }),
    TIMEOUT,
  );

  inviteStoreContract(
    () => ({
      store: new SupabaseInviteStore(stack.service),
      matches: new SupabaseStore(stack.service),
      host: stack.host.id,
      joiner: stack.joiner.id,
      third: stack.third.id,
      freshHost: freshId,
      code: () => stack.code(),
      write: (players) => writeOf(fresh(players)),
    }),
    TIMEOUT,
  );

  notifyStoreContract(
    () => ({
      store: new SupabaseNotifyStore(stack.service),
      players: [stack.host.id, stack.joiner.id],
      matches: async (count) => {
        const ids: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const game = fresh();
          await putIn(stack.service, writeOf(game));
          ids.push(game.record.matchId);
        }
        return ids;
      },
    }),
    TIMEOUT,
  );

  const stackReceipts = () => ({
    store: new SupabaseEntitlementStore(stack.service),
    player: () => freshId(),
    receipt: receipts.fresh,
    unmatched: receipts.unmatched,
    unmatchedDetails: receipts.unmatchedDetails,
  });
  entitlementReceiptsContract(stackReceipts, TIMEOUT);
  entitlementChargebacksContract(stackReceipts, TIMEOUT);

  // Gift codes: the redeem_gift_code SQL function under racing calls. Codes and players are new to each test, and every
  // row they leave (codes, the entitlements they gave, wrong guesses) is removed after the run.
  const giftHashes: string[] = [];
  const giftPlayers: string[] = [];
  const giftHash = (): string => {
    const id = freshId().replaceAll("-", "");
    const hash = `${id}${id}`;
    giftHashes.push(hash);
    return hash;
  };
  afterAll(async () => {
    if (giftPlayers.length > 0) {
      await stack.service.from("entitlement").delete().in("player", giftPlayers);
      await stack.service.from("gift_code_attempt").delete().in("player", giftPlayers);
    }
    if (giftHashes.length > 0) await stack.service.from("gift_code").delete().in("code_hash", giftHashes);
  }, TIMEOUT);
  giftCodeStoreContract(async (platforms) => {
    const hashes = platforms.map(() => giftHash());
    const rows = platforms.map((platform, i) => ({ code_hash: hashes[i], platform, created_at: 0 }));
    const made = await stack.service.from("gift_code").insert(rows);
    if (made.error) throw new Error(`making the test gift codes failed: ${made.error.code}`);
    const entitlements = new SupabaseEntitlementStore(stack.service);
    return {
      store: new SupabaseGiftCodeStore(stack.service),
      hashes,
      player: () => {
        const id = freshId();
        giftPlayers.push(id);
        return id;
      },
      unknownHash: giftHash,
      owned: (player) => entitlements.forPlayer(player),
    };
  }, TIMEOUT);

  // The replay archives (#811): files in the private `replays` bucket, removed after the run.
  const archiveIds: string[] = [];
  const archiveId = (): string => {
    const id = `contract-${freshId()}`;
    archiveIds.push(id);
    return id;
  };
  afterAll(async () => {
    if (archiveIds.length > 0) await stack.service.storage.from(REPLAY_BUCKET).remove(archiveIds.map(archiveFileName));
  }, TIMEOUT);
  archiveStoreContract(() => ({ store: new SupabaseArchiveStore(stack.service), freshId: archiveId }), TIMEOUT);

  it(
    "the stored archive is one gzip file, <matchId>.json.gz, starting with the gzip bytes 1f 8b",
    async () => {
      const id = archiveId();
      const { record, secret } = await finishedMatch("resign");
      const built = hostArchive(ruleset, record, secret);
      if (!built.ok) throw new Error(built.error.code);
      await new SupabaseArchiveStore(stack.service).put(id, { ...built.value, matchId: id });
      const { data, error } = await stack.service.storage.from(REPLAY_BUCKET).download(archiveFileName(id));
      expect(error).toBeNull();
      const bytes = new Uint8Array(await (data as unknown as { arrayBuffer(): Promise<ArrayBuffer> }).arrayBuffer());
      expect([bytes[0], bytes[1]]).toEqual([0x1f, 0x8b]);
    },
    TIMEOUT,
  );

  activeMatchStoreContract(
    () => ({
      store: new SupabaseStore(stack.service),
      fresh: () => fresh(),
      putIn: (write) => putIn(stack.service, write),
    }),
    TIMEOUT,
  );

  // Players who own nothing yet; an entitlement has no link to a user, so a fresh id is enough.
  const replayOwners: string[] = [];
  afterAll(async () => {
    if (replayOwners.length > 0) await stack.service.from("entitlement").delete().in("player", replayOwners);
  }, TIMEOUT);
  replayEndStoreContract(
    () => ({
      store: new SupabaseStore(stack.service),
      fresh: (players) => fresh(players),
      player: freshId,
      give: async (player) => {
        replayOwners.push(player);
        const { error } = await stack.service
          .from("entitlement")
          .insert({ player, platform: "web", source: "test", created_at: 0 });
        if (error) throw new Error(`giving the test Full Game failed: ${error.code}`);
      },
      takeBack: async (player) => {
        const { error } = await stack.service.from("entitlement").delete().eq("player", player);
        if (error) throw new Error(`taking the test Full Game back failed: ${error.code}`);
      },
      unknownId: () => stack.matchId(),
      putIn: (write) => putIn(stack.service, write),
    }),
    TIMEOUT,
  );

  deadlineStoreContract(
    () => ({
      store: new SupabaseStore(stack.service),
      players: [stack.host.id, stack.joiner.id],
      clocked: (rule, at) => createdWithClock(stack.matchId(), rule, at, { lio: stack.host.id, sae: stack.joiner.id }),
      plain: () => fresh(),
      unknownId: () => stack.matchId(),
      putIn: (write) => putIn(stack.service, write),
    }),
    TIMEOUT,
  );
});
