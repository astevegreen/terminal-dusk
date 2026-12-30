// The storage port behind how long replays are kept (docs/architecture.md, Decision 5; #811 criterion 18, #862): when each
// match ended, and which finished matches are among a Full Game owner's last 5. Read from the `match` and `entitlement`
// rows alone, never from `match_secret`. MemoryStore and SupabaseStore implement it.

/** One match's end, as the clean-up needs it: whether the game is over, and the row's `updated_at`. */
export type ReplayEnd = { matchId: string; over: boolean; updatedAt: number };

/** Which replays outlive the 5 days: what the `replay` function and account deletion need. */
export interface KeptReplayStore {
  /**
   * Of the named matches, the finished ones among the `OWNER_KEPT_REPLAYS` newest finished games of a player in them who
   * owns the Full Game now, on any platform. Voided games (host isVoided) are never kept and take no place. In no
   * particular order.
   */
  keptForOwners(matchIds: readonly string[]): Promise<string[]>;
}

/** What the replay clean-up needs from the match store. */
export interface ReplayEndStore extends KeptReplayStore {
  /** The end of each named match that has a row; an id with no row is left out. In no particular order. */
  ended(matchIds: readonly string[]): Promise<ReplayEnd[]>;
}
