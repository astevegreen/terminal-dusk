// What every runner gives back for one tester's session.
import type { GameServerSettings } from "../session.ts";

/** The game a tester plays: everything the game server needs but where it writes and whether it is closed. */
export type GameSettings = Omit<GameServerSettings, "outDir" | "closed">;

export type PlaySessionResult = {
  ended: string;
  turns: number | null;
  estCostUsd: number | null;
  usage?: Record<string, number>;
  isolation: string[];
  debrief: Record<string, unknown> | null;
  debriefRaw: string | null;
  stderr?: string;
};
