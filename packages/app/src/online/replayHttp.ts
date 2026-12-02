// The app's side of the replay Edge Function (#811, Part B): asks for a finished online game's recording and keeps
// only its four client fields (matchId, seedHash, status, frames), whatever else a reply carries (hard rule 2, CLAUDE.md
// Never). It never throws: anything but a good recording is "none", except 410 `replayExpired`, which is "expired".
import type { GameStatus } from "@terminal-dusk/engine";
import type { ReplayFrame } from "@terminal-dusk/host";
import type { ReplayRecording } from "../replay/recording.ts";
import { isObject, postFunction } from "./lobbyHttp.ts";
import type { LobbyEndpoint } from "./lobbyHttp.ts";

/** What asking for a replay gives: the recording, "expired" (kept 5 days, gone now), or null for no replay. */
export type ReplayLookup = ReplayRecording | "expired" | null;

/** Loads a finished game's replay. Never throws. */
export type LoadReplay = (matchId: string) => Promise<ReplayLookup>;

/** The recording in a 200 reply's body, copied from its four fields; null when the reply is not a finished game's. */
function recordingOf(body: unknown, matchId: string): ReplayRecording | null {
  if (!isObject(body) || !isObject(body.recording)) return null;
  const { matchId: id, seedHash, status, frames } = body.recording;
  if (id !== matchId || typeof seedHash !== "string") return null;
  if (!isObject(status) || status.kind !== "over") return null;
  if (!Array.isArray(frames) || frames.length === 0) return null;
  return { matchId: id, seedHash, status: status as GameStatus, frames: frames as ReplayFrame[] };
}

/**
 * A `loadReplay` for one project. `token` is the sign-in's access token; null (or a failing read) means signed out,
 * and the anon key is the bearer, as a watch link has no sign-in.
 */
export function replayLoader(endpoint: LobbyEndpoint, token: () => Promise<string | null>): LoadReplay {
  return async (matchId) => {
    try {
      const bearer = (await token().catch(() => null)) ?? endpoint.anonKey;
      const reply = await postFunction(endpoint, bearer, "replay", { matchId });
      if (reply === null) return null;
      if (reply.status === 410 && isObject(reply.body) && isObject(reply.body.error)) {
        return reply.body.error.code === "replayExpired" ? "expired" : null;
      }
      if (reply.status !== 200) return null;
      return recordingOf(reply.body, matchId);
    } catch {
      return null;
    }
  };
}
