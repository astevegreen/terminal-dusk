// The home menu's Replays list (docs/design/screen-layout.md, "Home menu screens"): the signed-in player's finished
// online games whose replays are still kept, newest first. It is My games' read of the `match` rows (myGames.ts, never
// the `seed` column, guarded by row-level security; Decision 5), narrowed to finished games that ended within the 5
// days (REPLAY_KEEP_MS, the server's own number) on the device clock. A voided game has no replay, so it is left out.
// The `replay` function stays the judge: a game at the edge of its 5 days opens to the viewer's "expired" line.
// Architect's decision, 10 Dec 2026: a client read like My games, not a new server function. It never throws.
import { isVoided, REPLAY_KEEP_MS } from "@terminal-dusk/host";
import { getTable, outcome, refuse } from "./lobbyHttp.ts";
import type { LobbyEndpoint, LobbyResult } from "./lobbyHttp.ts";
import { MY_GAMES_COLUMNS, UUID, myGame } from "./myGames.ts";
import type { MyGame } from "./myGames.ts";

/** The replays a row list gives at `now`: every row well formed, or null; then only live, finished, unvoided ones. */
function replays(body: unknown, playerId: string, since: number): MyGame[] | null {
  if (!Array.isArray(body)) return null;
  const list: MyGame[] = [];
  for (const row of body) {
    const game = myGame(row, playerId);
    if (game === null) return null;
    if (game.status.kind !== "over" || isVoided(game.status) || game.updatedAt < since) continue;
    list.push(game);
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** `playerId`'s finished games ended no more than 5 days before `now`, newest first. */
export async function myReplays(
  e: LobbyEndpoint,
  token: string | null,
  playerId: string,
  now: number,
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
    `updated_at=gte.${since}`,
    "order=updated_at.desc",
  ]);
  return outcome(reply, (body) => replays(body, playerId, since));
}
