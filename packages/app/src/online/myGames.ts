// The signed-in player's games, for the lobby (docs/architecture.md, Decision 5): their `match` rows over
// Supabase's REST endpoint, never the `seed` column, newest first. It never throws; one malformed row
// fails the whole call as `network`, so the screen never shows half a list.
import type { GameStatus, Side } from "@terminal-dusk/engine";
import { getTable, isObject, outcome, refuse } from "./lobbyHttp.ts";
import { parseClock } from "./matchClock.ts";
import type { LobbyEndpoint, LobbyResult } from "./lobbyHttp.ts";

/**
 * One of the player's games. `updatedAt` is the row's own time number. `ranked` is the row's ranked flag (#679),
 * true only for a game the matchmaker made; an invite game, or a row without the flag, is not ranked. myGames
 * always sets it; it is optional so a hand-built game (a test or a preview page) may leave it out, meaning not ranked.
 * `opponentDeleted` is there, and true, only when the other player deleted their account (#744): their id is null.
 * `myDeadline` is there only while the game is active and waits on the player's answer: the time, from the row's
 * deadline clock, by which they must answer (Continue game lists these games). A game without a well-formed clock
 * never has it.
 */
export type MyGame = {
  matchId: string;
  mySide: Side;
  status: GameStatus;
  updatedAt: number;
  ranked?: boolean;
  opponentDeleted?: true;
  myDeadline?: number;
};

/** The only columns read: never `seed`. `clock` is display data anyone who may read the row may read. */
export const MY_GAMES_COLUMNS = "match_id,lio_player,sae_player,status,updated_at,ranked,clock";

/** A player id the read may put into its filter. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A fresh copy of a complete `GameStatus`, or null. */
function gameStatus(v: unknown): GameStatus | null {
  if (!isObject(v)) return null;
  if (v.kind === "active") return { kind: "active" };
  if (v.kind !== "over" || typeof v.reason !== "string") return null;
  if (v.winner !== "lio" && v.winner !== "sae" && v.winner !== null) return null;
  return { kind: "over", winner: v.winner, reason: v.reason };
}

/** A player column's value: an id, or null for a player who deleted their account. */
const isSeat = (v: unknown): v is string | null => v === null || typeof v === "string";

/** One `match` row read as `playerId`'s game, or null when it is malformed or not theirs. Shared with myReplays.ts. */
export function myGame(row: unknown, playerId: string): MyGame | null {
  if (!isObject(row)) return null;
  const { match_id, lio_player, sae_player, updated_at } = row;
  if (typeof match_id !== "string" || match_id === "") return null;
  if (!isSeat(lio_player) || !isSeat(sae_player)) return null;
  if (typeof updated_at !== "number" || !Number.isSafeInteger(updated_at)) return null;
  const status = gameStatus(row.status);
  if (status === null) return null;
  // Only a finished game may lack a player (the match_players_until_over check); an active one without is malformed.
  if (status.kind === "active" && (lio_player === null || sae_player === null)) return null;
  let mySide: Side;
  if (lio_player === playerId) mySide = "lio";
  else if (sae_player === playerId) mySide = "sae";
  else return null;
  const game: MyGame = { matchId: match_id, mySide, status, updatedAt: updated_at, ranked: row.ranked === true };
  // A clock that can't be read only means the game's turn is unknown: the list still reads.
  const deadline = status.kind === "active" ? parseClock(row.clock)?.deadlines[mySide] : undefined;
  if (typeof deadline === "number") game.myDeadline = deadline;
  const opponent = mySide === "lio" ? sae_player : lio_player;
  return opponent === null ? { ...game, opponentDeleted: true } : game;
}

function games(body: unknown, playerId: string): MyGame[] | null {
  if (!Array.isArray(body)) return null;
  const list: MyGame[] = [];
  for (const row of body) {
    const game = myGame(row, playerId);
    if (game === null) return null;
    list.push(game);
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The games where `playerId` holds a seat, newest `updatedAt` first. */
export async function myGames(
  e: LobbyEndpoint,
  token: string | null,
  playerId: string,
): Promise<LobbyResult<MyGame[]>> {
  if (token === null) return refuse("notSignedIn");
  // The id goes into the filter, so anything but a UUID is refused before a request.
  if (typeof playerId !== "string" || !UUID.test(playerId)) return refuse("notSignedIn");
  const reply = await getTable(e, token, "match", [
    `select=${MY_GAMES_COLUMNS}`,
    `or=(lio_player.eq.${playerId},sae_player.eq.${playerId})`,
    "order=updated_at.desc",
  ]);
  return outcome(reply, (body) => games(body, playerId));
}
