// The storage port behind the replay clean-up (docs/architecture.md, Decision 5; #811 criterion 18, #862): when each
// match ended, read from the `match` row alone, never from `match_secret`. MemoryStore and SupabaseStore implement it.

/** One match's end, as the clean-up needs it: whether the game is over, and the row's `updated_at`. */
export type ReplayEnd = { matchId: string; over: boolean; updatedAt: number };

/** What the replay clean-up needs from the match store. */
export interface ReplayEndStore {
  /** The end of each named match that has a row; an id with no row is left out. In no particular order. */
  ended(matchIds: readonly string[]): Promise<ReplayEnd[]>;
}
