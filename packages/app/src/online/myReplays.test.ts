// The home menu's Replays list read (docs/design/screen-layout.md, "Home menu screens"): the signed-in player's
// finished games whose replays are still kept, newest first, over the same seed-free `match` read as My games.
import { OWNER_KEPT_REPLAYS, REPLAY_KEEP_MS, VOID_REASON } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MY_GAMES_COLUMNS } from "./myGames.ts";
import { myReplays } from "./myReplays.ts";
import { LOBBY_ANON_KEY, LOBBY_URL, OTHER, PLAYER, TOKEN, createFakeLobby } from "./test/fakeLobby.ts";

const NOW = 1_000_000_000_000;
const WON = { kind: "over", winner: "lio", reason: "victoryPoints" } as const;

const row = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  match_id: "m-1",
  lio_player: PLAYER,
  sae_player: OTHER,
  status: WON,
  updated_at: NOW - 1000,
  ranked: false,
  ...over,
});

describe("myReplays", () => {
  it("GETs the player's finished matches ended within the 5 days, selecting only My games' columns, newest first", async () => {
    const fake = createFakeLobby();
    fake.answerNext({ status: 200, body: [] });
    expect(await myReplays(fake.endpoint, TOKEN, PLAYER, NOW)).toEqual({ ok: true, value: [] });
    expect(fake.requests).toEqual([
      {
        url:
          `${LOBBY_URL}/rest/v1/match?select=${MY_GAMES_COLUMNS}` +
          `&or=(lio_player.eq.${PLAYER},sae_player.eq.${PLAYER})` +
          `&status->>kind=eq.over&updated_at=gte.${NOW - REPLAY_KEEP_MS}&order=updated_at.desc,match_id.desc`,
        method: "GET",
        headers: { apikey: LOBBY_ANON_KEY, Accept: "application/json", Authorization: `Bearer ${TOKEN}` },
        body: undefined,
      },
    ]);
    expect(fake.requests[0]?.url).not.toContain("seed");
  });

  it("gives each finished game as My games reads it, newest first", async () => {
    const fake = createFakeLobby();
    fake.answerNext({
      status: 200,
      body: [
        row({ match_id: "older", updated_at: NOW - 5000 }),
        row({ match_id: "newer", sae_player: null, ranked: true }),
      ],
    });
    expect(await myReplays(fake.endpoint, TOKEN, PLAYER, NOW)).toEqual({
      ok: true,
      value: [
        { matchId: "newer", mySide: "lio", status: WON, updatedAt: NOW - 1000, ranked: true, opponentDeleted: true },
        { matchId: "older", mySide: "lio", status: WON, updatedAt: NOW - 5000, ranked: false },
      ],
    });
  });

  it("leaves out a game voided by account deletion, which has no replay", async () => {
    const fake = createFakeLobby();
    const voided = { kind: "over", winner: null, reason: VOID_REASON };
    fake.answerNext({ status: 200, body: [row({ match_id: "voided", status: voided }), row({ match_id: "kept" })] });
    const result = await myReplays(fake.endpoint, TOKEN, PLAYER, NOW);
    expect(result.ok && result.value.map((g) => g.matchId)).toEqual(["kept"]);
  });

  it("leaves out a game still on, or one ended more than 5 days ago, should the server send one", async () => {
    const fake = createFakeLobby();
    fake.answerNext({
      status: 200,
      body: [
        row({ match_id: "on", status: { kind: "active" } }),
        row({ match_id: "expired", updated_at: NOW - REPLAY_KEEP_MS - 1 }),
        row({ match_id: "last-day", updated_at: NOW - REPLAY_KEEP_MS }),
      ],
    });
    const result = await myReplays(fake.endpoint, TOKEN, PLAYER, NOW);
    expect(result.ok && result.value.map((g) => g.matchId)).toEqual(["last-day"]);
  });

  it("asks for all an owner's finished games, and gives the last 5 however old, voided ones not counted", async () => {
    const fake = createFakeLobby();
    const old = NOW - 10 * REPLAY_KEEP_MS;
    const voided = { kind: "over", winner: null, reason: VOID_REASON };
    fake.answerNext({
      status: 200,
      body: [
        ...[1, 2, 3, 4, 5, 6, 7].map((n) => row({ match_id: `old-${n}`, updated_at: old - n })),
        row({ match_id: "voided", status: voided }),
      ],
    });
    const result = await myReplays(fake.endpoint, TOKEN, PLAYER, NOW, true);
    expect(OWNER_KEPT_REPLAYS).toBe(5);
    expect(result.ok && result.value.map((g) => g.matchId)).toEqual(["old-1", "old-2", "old-3", "old-4", "old-5"]);
    expect(fake.requests[0]?.url).toBe(
      `${LOBBY_URL}/rest/v1/match?select=${MY_GAMES_COLUMNS}` +
        `&or=(lio_player.eq.${PLAYER},sae_player.eq.${PLAYER})&status->>kind=eq.over&order=updated_at.desc,match_id.desc`,
    );
  });

  it("keeps the same 5 as the server when games ended at the same moment: the highest ids", async () => {
    const fake = createFakeLobby();
    const old = NOW - 10 * REPLAY_KEEP_MS;
    const ids = ["c", "a", "f", "b", "e", "d"];
    fake.answerNext({ status: 200, body: ids.map((id) => row({ match_id: id, updated_at: old })) });
    const result = await myReplays(fake.endpoint, TOKEN, PLAYER, NOW, true);
    expect(result.ok && result.value.map((g) => g.matchId)).toEqual(["f", "e", "d", "c", "b"]);
  });

  it("gives an owner every game of the last 5 days, more than 5 of them too, and then no older one", async () => {
    const fake = createFakeLobby();
    fake.answerNext({
      status: 200,
      body: [
        ...[1, 2, 3, 4, 5, 6].map((n) => row({ match_id: `new-${n}`, updated_at: NOW - n })),
        row({ match_id: "old", updated_at: NOW - REPLAY_KEEP_MS - 1 }),
      ],
    });
    const result = await myReplays(fake.endpoint, TOKEN, PLAYER, NOW, true);
    expect(result.ok && result.value).toHaveLength(6);
    expect(result.ok && result.value.some((g) => g.matchId === "old")).toBe(false);
  });

  it("is notSignedIn with no request when there is no token or the player id is not a UUID", async () => {
    const fake = createFakeLobby();
    expect(await myReplays(fake.endpoint, null, PLAYER, NOW)).toEqual({ ok: false, error: { code: "notSignedIn" } });
    expect(await myReplays(fake.endpoint, TOKEN, "x),or(id.gt.0", NOW)).toEqual({
      ok: false,
      error: { code: "notSignedIn" },
    });
    expect(fake.requests).toEqual([]);
  });

  it("a malformed row fails the whole list as network; a 401 is notSignedIn", async () => {
    const fake = createFakeLobby();
    fake.answerNext({ status: 200, body: [row(), row({ updated_at: "soon" })] });
    expect(await myReplays(fake.endpoint, TOKEN, PLAYER, NOW)).toEqual({ ok: false, error: { code: "network" } });
    fake.answerNext({ status: 401, body: {} });
    expect(await myReplays(fake.endpoint, TOKEN, PLAYER, NOW)).toEqual({ ok: false, error: { code: "notSignedIn" } });
  });
});
