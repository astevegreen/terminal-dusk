// The storage port behind the tool that ends matches on older rules (endOldMatches.ts): which matches are still being
// played, and under which ruleset, read from the `match` row alone, never from `match_secret`. MemoryStore and
// SupabaseStore implement it.

/** A match still being played, and the id of the ruleset it started with. */
export type ActiveMatch = { matchId: string; ruleset: string };

export interface ActiveMatchStore {
  /**
   * Up to `limit` active matches in the order of their ids, from just after the id `after` (from the first when null).
   * It may give fewer than `limit` while more remain; only an empty answer means there are no more.
   */
  active(after: string | null, limit: number): Promise<ActiveMatch[]>;
}
