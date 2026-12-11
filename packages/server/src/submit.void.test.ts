// Voiding a match through the write path (the owner's decision of 9 Dec 2026): saved with the same seq-guarded commit
// as every move, never rated, never archived, and safe to repeat.
import { pendingFor, SIDES } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import { VOID_REASON } from "@terminal-dusk/host";
import type { MatchSecret } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MemoryArchiveStore } from "./archiveStore.ts";
import type { RatingRow } from "./ratings.ts";
import { submit, voidMatch } from "./submit.ts";
import { NOW } from "./test/match.ts";
import { officialBody, rankedMatch, rankedWorld } from "./test/ranked.ts";

const VOIDED = { kind: "over", winner: null, reason: VOID_REASON };
const START: RatingRow = {
  player: "alice",
  rating: 1600,
  deviation: 80,
  volatility: 0.06,
  ranked_games: 4,
  lio_wins: 2,
  lio_losses: 1,
  lio_draws: 0,
  sae_wins: 1,
  sae_losses: 0,
  sae_draws: 0,
  updated_at: NOW,
};

/** The side whose decision waits. */
const waiting = (secret: MatchSecret): Side => SIDES.find((s) => pendingFor(secret.state, s) !== null)!;

describe("voidMatch", () => {
  it("ends a ranked match with no winner, and no rating changes for either player", async () => {
    const { store, deps } = rankedWorld(rankedMatch());
    store.putRating(START);
    const archives = new MemoryArchiveStore();
    const voided = await voidMatch({ ...deps, archives }, { matchId: "ranked-1", now: NOW + 5 });
    expect(voided).toEqual({ ok: true, value: { seq: 1, effects: [] } });
    const stored = store.stored("ranked-1")!;
    expect(stored.record.status).toEqual(VOIDED);
    expect(stored.record.seed).toBeUndefined();
    expect(stored.frames.sae.view.public.status).toEqual(VOIDED);
    expect(store.ratingChanges("ranked-1")).toEqual([]);
    expect(await store.ratings(["alice", "bob"])).toEqual([START]);
    expect(archives.puts).toBe(0);
    const { match } = (await store.rows("ranked-1"))!;
    expect(match.status).toEqual(VOIDED);
    expect(match.seed).toBeNull();
  });

  it("works when the server no longer has the match's ruleset", async () => {
    const { store, deps } = rankedWorld(rankedMatch());
    const voided = await voidMatch({ ...deps, ruleset: () => undefined }, { matchId: "ranked-1", now: NOW + 5 });
    expect(voided.ok).toBe(true);
    expect(store.stored("ranked-1")!.record.status).toEqual(VOIDED);
  });

  it("a repeat call changes nothing: the match is already over", async () => {
    const { store, deps } = rankedWorld(rankedMatch());
    await voidMatch(deps, { matchId: "ranked-1", now: NOW + 5 });
    const before = store.stored("ranked-1");
    expect(await voidMatch(deps, { matchId: "ranked-1", now: NOW + 6 })).toMatchObject({
      ok: false,
      error: { code: "gameOver" },
    });
    expect(store.stored("ranked-1")).toEqual(before);
  });

  it("a missing match is matchNotFound", async () => {
    const { deps } = rankedWorld(rankedMatch());
    expect(await voidMatch(deps, { matchId: "nope", now: NOW })).toMatchObject({
      ok: false,
      error: { code: "matchNotFound" },
    });
  });

  it("a move saved first makes it staleSeq, and nothing of the void is written", async () => {
    const { store, deps } = rankedWorld(rankedMatch());
    const load = store.load.bind(store);
    store.load = async (id) => {
      const loaded = await load(id);
      const { secret } = loaded!;
      const side = waiting(secret);
      const player = side === "lio" ? "alice" : "bob";
      store.load = load;
      await submit(deps, { matchId: id, player, body: officialBody(0, secret, side), now: NOW + 1 });
      return loaded;
    };
    expect(await voidMatch(deps, { matchId: "ranked-1", now: NOW + 5 })).toMatchObject({
      ok: false,
      error: { code: "staleSeq" },
    });
    expect(store.stored("ranked-1")!.record.status).toEqual({ kind: "active" });
  });

  it("after a void, neither player can answer or resign", async () => {
    const { store, deps } = rankedWorld(rankedMatch());
    const { secret } = (await store.load("ranked-1"))!;
    const side = waiting(secret);
    await voidMatch(deps, { matchId: "ranked-1", now: NOW + 5 });
    const answer = await submit(deps, {
      matchId: "ranked-1",
      player: side === "lio" ? "alice" : "bob",
      body: officialBody(1, secret, side),
      now: NOW + 6,
    });
    const resign = await submit(deps, { matchId: "ranked-1", player: "bob", body: { resign: true }, now: NOW + 6 });
    expect(answer).toMatchObject({ ok: false, error: { code: "gameOver" } });
    expect(resign).toMatchObject({ ok: false, error: { code: "gameOver" } });
    expect(store.ratingChanges("ranked-1")).toEqual([]);
  });
});
