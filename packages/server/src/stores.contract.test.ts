// The store contracts (test/contracts/) run against the in-memory stores; stores.contract.stack.test.ts runs the
// same contracts against their Supabase twins, so the fakes cannot drift from the real tables unseen.
import { describe } from "vitest";
import { MemoryArchiveStore } from "./archiveStore.ts";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { inviteCode } from "./inviteCode.ts";
import { MemoryInviteStore } from "./inviteStore.ts";
import { MemoryNotifyStore } from "./notifyStore.ts";
import { MemoryStore } from "./store.ts";
import { archiveStoreContract } from "./test/contracts/archiveStore.ts";
import { deadlineStoreContract } from "./test/contracts/deadlineStore.ts";
import { entitlementChargebacksContract } from "./test/contracts/entitlementChargebacks.ts";
import { entitlementReceiptsContract } from "./test/contracts/entitlementReceipts.ts";
import { MemoryGiftCodeStore } from "./giftCodeStore.ts";
import { giftCodeStoreContract } from "./test/contracts/giftCodeStore.ts";
import { inviteStoreContract } from "./test/contracts/inviteStore.ts";
import { matchStoreContract } from "./test/contracts/matchStore.ts";
import { notifyStoreContract } from "./test/contracts/notifyStore.ts";
import { activeMatchStoreContract } from "./test/contracts/activeMatchStore.ts";
import { replayEndStoreContract } from "./test/contracts/replayEndStore.ts";
import { createdWithClock } from "./test/deadlines.ts";
import { created } from "./test/match.ts";
import { writeOf } from "./test/stack.ts";

let ids = 0;
/** The next number no test has used. */
const next = (): number => {
  ids += 1;
  return ids;
};
const freshMatchId = (): string => `contract-${next()}`;

describe("MemoryStore keeps the MatchStore contract", () => {
  matchStoreContract(() => {
    const store = new MemoryStore();
    return {
      store,
      fresh: () => created(freshMatchId()),
      putIn: (write) => Promise.resolve(store.insert(write.record.matchId, write)),
      forgetRatings: () => Promise.resolve(),
      changesOf: (matchId) => Promise.resolve(store.ratingChanges(matchId)),
    };
  });
});

describe("MemoryArchiveStore keeps the ArchiveStore contract", () => {
  archiveStoreContract(() => ({ store: new MemoryArchiveStore(), freshId: freshMatchId }));
});

describe("MemoryStore keeps the ReplayEndStore contract", () => {
  replayEndStoreContract(() => {
    const entitlements = new MemoryEntitlementStore();
    const store = new MemoryStore(entitlements);
    return {
      store,
      fresh: (players) => created(freshMatchId(), players),
      player: () => `player-${next()}`,
      give: (player) => entitlements.grant(player, { platform: "web", source: "test" }),
      takeBack: (player) => entitlements.revokeAll(player),
      unknownId: freshMatchId,
      putIn: (write) => Promise.resolve(store.insert(write.record.matchId, write)),
    };
  });
});

describe("MemoryStore keeps the ActiveMatchStore contract", () => {
  activeMatchStoreContract(() => {
    const store = new MemoryStore();
    return {
      store,
      fresh: () => created(freshMatchId()),
      putIn: (write) => Promise.resolve(store.insert(write.record.matchId, write)),
    };
  });
});

describe("MemoryInviteStore keeps the InviteStore contract", () => {
  inviteStoreContract(() => {
    const matches = new MemoryStore();
    return {
      store: new MemoryInviteStore(matches),
      matches,
      host: "host-hana",
      joiner: "joiner-jo",
      third: "third-tess",
      freshHost: () => `host-${next()}`,
      code: () => inviteCode(),
      write: (players) => writeOf(created(freshMatchId(), players)),
    };
  });
});

describe("MemoryNotifyStore keeps the NotifyStore contract", () => {
  notifyStoreContract(() => ({
    store: new MemoryNotifyStore(),
    players: ["player-alice", "player-bob"],
    matches: (count) => Promise.resolve(Array.from({ length: count }, freshMatchId)),
  }));
});

describe("MemoryStore keeps the DeadlineStore contract", () => {
  deadlineStoreContract(() => {
    const store = new MemoryStore();
    return {
      store,
      players: ["alice", "bob"],
      clocked: (rule, at) => createdWithClock(freshMatchId(), rule, at),
      plain: () => created(freshMatchId()),
      unknownId: freshMatchId,
      putIn: (write) => Promise.resolve(store.insert(write.record.matchId, write)),
    };
  });
});

const memoryReceipts = () => {
  const store = new MemoryEntitlementStore();
  return {
    store,
    player: () => `player-${next()}`,
    receipt: () => `receipt-${next()}`,
    unmatched: (source: string, receiptRef: string) => Promise.resolve(store.unmatchedFor(source, receiptRef)),
    unmatchedDetails: (source: string, receiptRef: string) =>
      Promise.resolve(store.unmatchedDetailsFor(source, receiptRef)),
  };
};

describe("MemoryEntitlementStore keeps the EntitlementReceipts contract", () => {
  entitlementReceiptsContract(memoryReceipts);
  entitlementChargebacksContract(memoryReceipts);
});

/** A 64-character hex hash no other test has used, as the gift code table keeps. */
const hashOf = (): string => next().toString(16).padStart(64, "0");

describe("MemoryGiftCodeStore keeps the GiftCodeStore contract", () => {
  giftCodeStoreContract((platforms) => {
    const entitlements = new MemoryEntitlementStore();
    const hashes = platforms.map(() => hashOf());
    const store = new MemoryGiftCodeStore(
      entitlements,
      platforms.map((platform, i) => ({ hash: hashes[i]!, platform })),
    );
    return Promise.resolve({
      store,
      hashes,
      player: () => `player-${next()}`,
      unknownHash: hashOf,
      owned: (player) => entitlements.forPlayer(player),
    });
  });
});
