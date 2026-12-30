// How long a finished online game's replay is kept (owner's decision, 2 Dec 2026; docs/architecture.md, Decision 5).
// It lives here so the server (archive.ts, which serves and expires replays) and the app (the home menu's Replays
// list, which leaves expired ones out) use the one number.

/** How long a finished game's replay is kept and served: 5 days after the finishing step was saved. */
export const REPLAY_KEEP_MS = 5 * 24 * 60 * 60 * 1000;

/**
 * How many of a player's newest finished online games keep their replay for as long as the player owns the Full Game,
 * however long ago they ended (owner's decision, 27 Dec 2026). To keep more, a buyer saves a replay to a file.
 */
export const OWNER_KEPT_REPLAYS = 5;
