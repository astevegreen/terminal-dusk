// Pieces every runner shares: the game server's location and settings, the debrief parser, the round log and the
// PATH lookup.
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { GameKind, OnlineRole } from "./games.ts";

export const GAME_SERVER_SCRIPT = fileURLToPath(new URL("gameServer.ts", import.meta.url));

/** The AI's difficulty the game is played against (the home panel's choice, set before the page loads). */
export type AiTier = "easy" | "medium" | "hard";

/** How a tester plays online (accounts.ts). */
export type OnlinePlay = {
  /** The server stack's address. */
  stackUrl: string;
  /** The file holding their sign-in, when they start signed in. */
  sessionFile?: string;
  /** Their address and the mail catcher it is read from, when they sign in by email (--sign-in email). */
  email?: { address: string; mailUrl: string };
  /** How they meet the scripted rival, and the invite code it gives them to join with (rival.ts). */
  role?: OnlineRole;
  code?: string;
};

export type GameServerSettings = {
  /** The page the tester starts on: the built app's home, or the owner's or buyer's page (serve.ts). */
  gameUrl: string;
  /** Which game it is: it decides what the page's stand-ins answer (paddleStandIn.ts) and the tester's errand. */
  kind?: GameKind;
  outDir: string;
  closed?: boolean;
  imgWidth?: number;
  stallLimit?: number;
  plant?: string | null;
  /** The page's random numbers start here (e2e/start.ts fixRandom), so the game can be played again. */
  seed?: number;
  tier?: AiTier;
  /** The online game only. */
  online?: OnlinePlay;
};

/** The game server's own settings (see gameServer.ts); the caller adds the OS environment. */
export function gameServerVars(s: GameServerSettings): Record<string, string> {
  const env: Record<string, string> = { PLAYTEST_GAME_URL: s.gameUrl, PLAYTEST_OUT_DIR: s.outDir };
  if (s.kind) env["PLAYTEST_GAME"] = s.kind;
  if (s.imgWidth) env["PLAYTEST_IMG_WIDTH"] = String(s.imgWidth);
  if (s.stallLimit) env["PLAYTEST_STALL_LIMIT"] = String(s.stallLimit);
  if (s.plant) env["PLAYTEST_PLANT"] = s.plant;
  if (s.seed !== undefined) env["PLAYTEST_SEED"] = String(s.seed);
  if (s.tier) env["PLAYTEST_AI"] = s.tier;
  if (s.online) {
    env["PLAYTEST_STACK_URL"] = s.online.stackUrl;
    if (s.online.sessionFile) env["PLAYTEST_SESSION_FILE"] = s.online.sessionFile;
    if (s.online.email) {
      env["PLAYTEST_EMAIL"] = s.online.email.address;
      env["PLAYTEST_MAIL_URL"] = s.online.email.mailUrl;
    }
  }
  if (s.closed) env["PLAYTEST_CLOSED"] = "1";
  return env;
}

/** The JSON object in a debrief answer, or null when there is none. */
export function parseDebrief(text: unknown): Record<string, unknown> | null {
  const s = typeof text === "string" ? text : "";
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value: unknown = JSON.parse(s.slice(start, end + 1));
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function log(msg: string): void {
  process.stdout.write(`[playtest ${new Date().toISOString().slice(11, 19)}] ${msg}\n`);
}

/** An executable's absolute path, found on PATH once, so no later call resolves a bare name. */
export function findOnPath(name: string): string {
  const exts = process.platform === "win32" ? [".exe", ".cmd", ""] : [""];
  for (const dir of (process.env["PATH"] ?? "").split(delimiter)) {
    for (const ext of exts) {
      const candidate = join(dir, name + ext);
      if (dir && existsSync(candidate)) return candidate;
    }
  }
  throw new Error(`${name} not found on PATH`);
}
