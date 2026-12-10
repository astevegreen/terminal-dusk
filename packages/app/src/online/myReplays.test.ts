// The home menu's Replays list read (docs/design/screen-layout.md, "Home menu screens"): the signed-in player's
// finished games whose replays are still kept, newest first, over the same seed-free `match` read as My games.
import { REPLAY_KEEP_MS, VOID_REASON } from "@terminal-dusk/host";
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
          `&status->>kind=eq.over&updated_at=gte.${NOW - REPLAY_KEEP_MS}&order=updated_at.desc`,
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
