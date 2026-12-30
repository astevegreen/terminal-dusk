// The home menu's Replays list (docs/design/screen-layout.md, "Home menu screens"): the signed-in player's finished
// online games whose replays are still kept, newest first. It is My games' read of the `match` rows (myGames.ts, never
// the `seed` column, guarded by row-level security; Decision 5), narrowed to finished games that ended within the 5
// days (REPLAY_KEEP_MS, the server's own number) on the device clock. An owner of the Full Game also gets their last 5
// (OWNER_KEPT_REPLAYS) however old, by the server's own rule (kept_replays). A voided game has no replay, so it is left out.
// The `replay` function stays the judge: a game at the edge of its 5 days opens to the viewer's "expired" line.
// Architect's decision, 10 Dec 2026: a client read like My games, not a new server function. It never throws.
import { isVoided, OWNER_KEPT_REPLAYS, REPLAY_KEEP_MS } from "@terminal-dusk/host";
import { getTable, outcome, refuse } from "./lobbyHttp.ts";
import type { LobbyEndpoint, LobbyResult } from "./lobbyHttp.ts";
import { MY_GAMES_COLUMNS, UUID, myGame } from "./myGames.ts";
import type { MyGame } from "./myGames.ts";

/** Newest first; games that ended at the same moment by id, as kept_replays orders them. */
function newestFirst(a: MyGame, b: MyGame): number {
  if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
  if (a.matchId === b.matchId) return 0;
  return a.matchId < b.matchId ? 1 : -1;
}

/**
 * The replays a row list gives, newest first: every row well formed, or null; then only finished, unvoided games that
 * ended at `since` or later, or are among the newest `kept`.
 */
function replays(body: unknown, playerId: string, since: number, kept: number): MyGame[] | null {
  if (!Array.isArray(body)) return null;
  const list: MyGame[] = [];
  for (const row of body) {
    const game = myGame(row, playerId);
    if (game === null) return null;
    if (game.status.kind !== "over" || isVoided(game.status)) continue;
    list.push(game);
  }
  return list.toSorted(newestFirst).filter((game, place) => place < kept || game.updatedAt >= since);
}

/**
 * `playerId`'s finished games ended no more than 5 days before `now`, newest first; for an owner of the Full Game
 * (`owns`) their last 5 too, however old.
 */
export async function myReplays(
  e: LobbyEndpoint,
  token: string | null,
  playerId: string,
  now: number,
  owns = false,
): Promise<LobbyResult<MyGame[]>> {
  if (token === null) return refuse("notSignedIn");
  // The id goes into the filter, so anything but a UUID is refused before a request.
  if (typeof playerId !== "string" || !UUID.test(playerId)) return refuse("notSignedIn");
  // Exactly 5 days is still kept, as the server's replayExpired says.
  const since = now - REPLAY_KEEP_MS;
  const reply = await getTable(e, token, "match", [
    `select=${MY_GAMES_COLUMNS}`,
    `or=(lio_player.eq.${playerId},sae_player.eq.${playerId})`,
    "status->>kind=eq.over",
    ...(owns ? [] : [`updated_at=gte.${since}`]),
    "order=updated_at.desc,match_id.desc",
  ]);
  return outcome(reply, (body) => replays(body, playerId, since, owns ? OWNER_KEPT_REPLAYS : 0));
}
