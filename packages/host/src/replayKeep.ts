// How long a finished online game's replay is kept (owner's decision, 2 Dec 2026; docs/architecture.md, Decision 5).
// It lives here so the server (archive.ts, which serves and expires replays) and the app (the home menu's Replays
// list, which leaves expired ones out) use the one number.

/** How long a finished game's replay is kept and served: 5 days after the finishing step was saved. */
export const REPLAY_KEEP_MS = 5 * 24 * 60 * 60 * 1000;
