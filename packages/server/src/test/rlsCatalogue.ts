// Shared setup of the row-level security catalogue tests (migrations/rlsCatalogue.test.ts reads, migrations/rlsCatalogueWrites.test.ts
// writes): the CATALOGUE of every table, who may read its rows, and the seeding and clean-up each test file runs on the
// local Supabase stack. See rlsCatalogue.test.ts for what the checks prove.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll } from "vitest";
import { cleanUp, makeUser, newGame, putIn, writeOf } from "./stack.ts";
import type { TestUser } from "./stack.ts";
import { rowsFor } from "../rows.ts";
import { client, freshId, type StackKeys } from "../migrations/localStack.ts";

export type Row = Record<string, unknown>;
export type Who = "player" | "stranger" | "signedOut";

export const NOW = 1_700_000_000_000;
export const PERMISSION_DENIED = "42501";
export const WHO: Who[] = ["player", "stranger", "signedOut"];

// The server package has no DOM types, so the runtime's fetch is typed here for the one call below.
type Reply = { ok: boolean; status: number; json(): Promise<unknown> };
const fetchFn = (
  globalThis as unknown as {
    fetch: (url: string, init: { headers: Record<string, string> }) => Promise<Reply>;
  }
).fetch;

/**
 * What the tests seed: a full match between two players, a spare bare match, an invite, an alert, an entitlement,
 * a gift code, a wrong gift code guess, a refunded and an unmatched receipt under `receipt`, and the LIO player's
 * rating and a matchmaking ticket.
 */
export type Seeded = {
  matchId: string;
  spareId: string;
  code: string;
  player: string;
  giftHash: string;
  receipt: string;
};

/** One table: how to find the test's rows, which of them anyone may read, and a valid new row and change to try. */
type Entry = {
  /** The column and value that pick out this test's rows. */
  scope: (s: Seeded) => [string, string];
  /** Whether a stranger or a signed-out client may read this row. */
  public: (row: Row) => boolean;
  /** Whether the test match's LIO player may read this row (the seeded entitlement is theirs). */
  player: (row: Row) => boolean;
  /** A new row the table would accept, made from a seeded one, for the insert attempt. */
  fresh: (row: Row, s: Seeded) => Row;
  /** A change to a seeded row, for the update attempt. */
  touch: (row: Row) => Row;
};

const byMatch = (s: Seeded): [string, string] => ["match_id", s.matchId];
const byReceipt = (s: Seeded): [string, string] => ["receipt_ref", s.receipt];
const nobody = () => false;
const spectator = (row: Row) => row.viewer === "spectator";
const ownSide = (row: Row) => row.viewer === "spectator" || row.viewer === "lio";

/** Every table the database exposes. A new table goes here, with who may read it; nobody but the server writes. */
export const CATALOGUE: Record<string, Entry> = {
  match: {
    scope: byMatch,
    public: () => true,
    player: () => true,
    fresh: (row) => ({ ...row, match_id: `test-${freshId()}` }),
    touch: (row) => ({ updated_at: Number(row.updated_at) + 1 }),
  },
  match_secret: {
    scope: byMatch,
    public: nobody,
    player: nobody,
    fresh: (row, s) => ({ ...row, match_id: s.spareId }),
    touch: () => ({ secret: { touched: true } }),
  },
  match_view: {
    scope: byMatch,
    public: spectator,
    player: ownSide,
    fresh: (row, s) => ({ ...row, match_id: s.spareId }),
    touch: (row) => ({ seq: Number(row.seq) + 1 }),
  },
  match_event: {
    scope: byMatch,
    public: spectator,
    player: ownSide,
    fresh: (row, s) => ({ ...row, match_id: s.spareId }),
    touch: () => ({ events: [] }),
  },
  match_invite: {
    scope: (s) => ["code", s.code],
    public: nobody,
    player: nobody,
    fresh: (row) => ({ ...row, code: freshId() }),
    touch: (row) => ({ created_at: Number(row.created_at) + 1 }),
  },
  notify_queue: {
    scope: byMatch,
    public: nobody,
    player: nobody,
    fresh: (row, s) => ({ ...row, match_id: s.spareId }),
    touch: () => ({ sent_at: NOW }),
  },
  entitlement: {
    scope: (s) => ["player", s.player],
    public: nobody,
    player: () => true,
    fresh: (row) => Object.fromEntries(Object.entries(row).filter(([column]) => column !== "id")),
    touch: () => ({ source: "touched" }),
  },
  gift_code: {
    scope: (s) => ["code_hash", s.giftHash],
    public: nobody,
    player: nobody,
    fresh: (row) => ({ ...row, code_hash: `${freshId()}${freshId()}`.replaceAll("-", "") }),
    touch: () => ({ platform: "steam" }),
  },
  gift_code_attempt: {
    scope: (s) => ["player", s.player],
    public: nobody,
    player: nobody,
    fresh: (row) => row,
    touch: (row) => ({ attempted_at: Number(row.attempted_at) + 1 }),
  },
  checkout_attempt: {
    scope: (s) => ["player", s.player],
    public: nobody,
    player: nobody,
    fresh: (row) => row,
    touch: (row) => ({ attempted_at: Number(row.attempted_at) + 1 }),
  },
  entitlement_refund: {
    scope: byReceipt,
    public: nobody,
    player: nobody,
    fresh: (row) => ({ ...row, receipt_ref: freshId() }),
    touch: (row) => ({ refunded_at: Number(row.refunded_at) + 1 }),
  },
  entitlement_chargeback: {
    scope: byReceipt,
    public: nobody,
    player: nobody,
    fresh: (row) => ({ ...row, receipt_ref: freshId() }),
    touch: (row) => ({ reversed_at: Number(row.reversed_at) + 1 }),
  },
  rating: {
    scope: (s) => ["player", s.player],
    public: () => true,
    player: () => true,
    fresh: (row) => ({ ...row, player: freshId() }),
    touch: (row) => ({ rating: Number(row.rating) + 1 }),
  },
  rating_change: {
    scope: (s) => ["player", s.player],
    public: () => true,
    player: () => true,
    fresh: (row) => ({ ...row, match_id: `rls-${freshId()}` }),
    touch: (row) => ({ rating_after: Number(row.rating_after) + 1 }),
  },
  seek: {
    scope: (s) => ["player", s.player],
    public: nobody,
    player: () => true,
    fresh: (row) => ({ ...row, id: freshId() }),
    touch: (row) => ({ rating: Number(row.rating) + 1 }),
  },
  checkout_unmatched: {
    scope: byReceipt,
    public: nobody,
    player: nobody,
    fresh: (row) => ({ ...row, receipt_ref: freshId() }),
    touch: (row) => ({ created_at: Number(row.created_at) + 1 }),
  },
};
/** Code-unit order, which is what a plain sort gives, so no list changes order. */
const byCodeUnit = (a: string, b: string): number => {
  if (a < b) return -1;
  return a > b ? 1 : 0;
};
export const TABLES = Object.keys(CATALOGUE).toSorted(byCodeUnit);

/** The table names in the stack's API description (PostgREST's OpenAPI root), read with the service key. */
export async function exposedTables(keys: StackKeys): Promise<string[]> {
  const response = await fetchFn(`${keys.url}/rest/v1/`, {
    headers: { apikey: keys.serviceKey, Authorization: `Bearer ${keys.serviceKey}` },
  });
  if (!response.ok) throw new Error(`the API description did not load: HTTP ${response.status}`);
  const description = (await response.json()) as { definitions?: Record<string, unknown> };
  if (!description.definitions) throw new Error("the API description lists no tables");
  return Object.keys(description.definitions).toSorted(byCodeUnit);
}

/**
 * Registers the seeding (beforeAll) and clean-up (afterAll) inside the caller's describe, and returns what the
 * checks use. `state.service` and `state.seeded` are set by the seeding; read them through `ready`.
 */
export function setUpCatalogue(keys: StackKeys) {
  const state: { service: SupabaseClient | undefined; seeded: Seeded | undefined } = {
    service: undefined,
    seeded: undefined,
  };
  const users: TestUser[] = [];
  const matchIds: string[] = [];
  const clients = {} as Record<Who, SupabaseClient>;

  const ready = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error("the row-level security test setup has not run yet");
    return value;
  };
  const insert = async (table: string, row: Row | Row[]) => {
    const { error } = await ready(state.service)
      .from(table)
      .insert(row as never);
    if (error) throw new Error(`could not put in the ${table} test row: ${error.code}`);
  };
  /**
   * Where each of `read` sits in `all`, or -1 for a row not there. Checks compare these positions, never the rows
   * themselves, so a failing check prints no secret state or seed into a public CI log.
   */
  const positions = (all: Row[], read: Row[]): number[] => {
    const texts = all.map((row) => JSON.stringify(row));
    return read.map((row) => texts.indexOf(JSON.stringify(row)));
  };
  const positionsWhere = (all: Row[], keep: (row: Row) => boolean): number[] =>
    all.flatMap((row, i) => (keep(row) ? [i] : []));
  /** This test's rows of a table, as `db` reads them, in a fixed order; a permission error reads as no rows. */
  const rowsOf = async (db: SupabaseClient, table: string): Promise<Row[]> => {
    const [column, value] = CATALOGUE[table]!.scope(ready(state.seeded));
    const { data, error } = await db.from(table).select("*").eq(column, value);
    if (error?.code === PERMISSION_DENIED) return [];
    if (error) throw new Error(`reading ${table} failed with ${error.code}`);
    return (data as Row[])
      .map((row) => JSON.stringify(row))
      .toSorted(byCodeUnit)
      .map((text) => JSON.parse(text) as Row);
  };

  beforeAll(async () => {
    state.service = client(keys.url, keys.serviceKey);
    const service = state.service;
    // Each id is kept for clean-up as soon as it exists, so a setup that fails part-way leaves nothing behind.
    for (const name of ["rls-lio", "rls-sae", "rls-stranger"]) users.push(await makeUser(keys, service, name));
    const [lio, sae, stranger] = users;
    clients.player = lio!.db;
    clients.stranger = stranger!.db;
    clients.signedOut = client(keys.url, keys.anonKey);

    const game = newGame({ lio: lio!.id, sae: sae!.id });
    const spare = newGame({ lio: lio!.id, sae: sae!.id });
    const ids = { matchId: game.record.matchId, spareId: spare.record.matchId };
    const giftHash = `${freshId()}${freshId()}`.replaceAll("-", "");
    const seeded: Seeded = { ...ids, code: freshId(), player: lio!.id, giftHash, receipt: freshId() };
    state.seeded = seeded;
    matchIds.push(seeded.matchId, seeded.spareId);
    await putIn(service, writeOf(game));
    await insert("match", rowsFor(writeOf(spare)).match);
    await insert("match_invite", {
      code: seeded.code,
      host_id: lio!.id,
      mode: "random",
      host_side: null,
      created_at: NOW,
    });
    await insert("notify_queue", { match_id: seeded.matchId, player: lio!.id, seq: 0, queued_at: NOW, waiting_seq: 0 });
    await insert("entitlement", { player: lio!.id, platform: "web", source: "rls-test", created_at: NOW });
    await insert("gift_code", { code_hash: seeded.giftHash, platform: "web", created_at: NOW });
    await insert("gift_code_attempt", { player: lio!.id, attempted_at: NOW });
    await insert("checkout_attempt", { player: lio!.id, attempted_at: NOW });
    const receipt = { source: "rls-test", receipt_ref: seeded.receipt };
    await insert("entitlement_refund", { ...receipt, refunded_at: NOW });
    await insert("entitlement_chargeback", { ...receipt, charged_back_at: NOW });
    await insert("checkout_unmatched", { ...receipt, reason: "noPlayerId", created_at: NOW });
    await insert("seek", {
      id: freshId(),
      player: lio!.id,
      rating: 1500,
      preset: "normal",
      side: null,
      created_at: NOW,
      platform: "web",
    });
    await insert("rating", {
      player: lio!.id,
      rating: 1662.31,
      deviation: 290.32,
      volatility: 0.06,
      ranked_games: 1,
      lio_wins: 1,
      lio_losses: 0,
      lio_draws: 0,
      sae_wins: 0,
      sae_losses: 0,
      sae_draws: 0,
      updated_at: NOW,
    });
    const change = { player: lio!.id, rating_before: 1500, rating_after: 1662.5, ranked_games: 1, created_at: NOW };
    await insert("rating_change", { ...change, match_id: `rls-${seeded.receipt}` });
  }, 60_000);

  afterAll(async () => {
    const { service, seeded } = state;
    if (!service) return;
    if (seeded) {
      await service.from("match_invite").delete().eq("code", seeded.code);
      await service.from("entitlement").delete().eq("player", seeded.player);
      await service.from("gift_code").delete().eq("code_hash", seeded.giftHash);
      await service.from("gift_code_attempt").delete().eq("player", seeded.player);
      await service.from("seek").delete().eq("player", seeded.player);
      await service.from("checkout_attempt").delete().eq("player", seeded.player);
      await service.from("rating").delete().eq("player", seeded.player);
      await service.from("rating_change").delete().eq("player", seeded.player);
      await Promise.all(
        ["entitlement_refund", "entitlement_chargeback", "checkout_unmatched"].map((table) =>
          service.from(table).delete().eq("receipt_ref", seeded.receipt),
        ),
      );
    }
    await cleanUp(service, matchIds, users);
  }, 60_000);

  return { state, ready, positions, positionsWhere, rowsOf, clients };
}
