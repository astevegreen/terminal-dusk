// The worlds a tester's browser opens in (--game), and how long each one's game runs by default (#1238, Decision
// (architect)): free is the built app as a guest opens it, with room for the short game (3 turns);
// full is an owner's home, with room for the 10-turn game or the 2025-2027 game; both have the same games to pick; purchase is the web shop, up to owning the game;
// online is play against other people, on the computer's own server stack (accounts.ts).
export const GAMES = ["free", "full", "purchase", "online"] as const;
export type GameKind = (typeof GAMES)[number];

/**
 * How an online tester meets the scripted rival (--online-role, rival.ts): they start a game and the rival joins it by
 * its invite code, they join the rival's by its code, or both search for a ranked game.
 */
export const ONLINE_ROLES = ["host", "join", "ranked"] as const;
export type OnlineRole = (typeof ONLINE_ROLES)[number];

/**
 * How an online tester signs in (--sign-in): already signed in when they start, or through the game's own screens with
 * a code sent to their email, which they read with the read_email tool.
 */
export const SIGN_INS = ["ready", "email"] as const;
export type SignInWay = (typeof SIGN_INS)[number];

export type GameDefaults = {
  /** The tester's agent turns (each one action, more or less): enough to finish the game with room to look around. */
  turns: number;
  /** Minutes before the tester is stopped. */
  timeoutMin: number;
};

/** Each game's defaults; --turns and --timeout-min override them when given. */
export const GAME_DEFAULTS: Readonly<Record<GameKind, GameDefaults>> = {
  free: { turns: 200, timeoutMin: 60 },
  full: { turns: 1000, timeoutMin: 240 },
  purchase: { turns: 80, timeoutMin: 30 },
  online: { turns: 1000, timeoutMin: 300 },
};
