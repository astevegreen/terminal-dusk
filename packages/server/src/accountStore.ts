// The account deletion port (docs/architecture.md, "Accounts and purchases"; #744): what deleteAccountHandler.ts needs
// from storage besides the match store. The Supabase adapter is supabaseAccountStore.ts; tests use test/accounts.ts.
import type { PlayerId } from "@terminal-dusk/host";

/** Every call is safe to repeat, so a deletion that failed part-way can be run again. */
export interface AccountStore {
  /** Withdraws the player's open searches and unused invites, so no new match starts from them. */
  withdraw(player: PlayerId): Promise<void>;
  /** The ids of matches the player is in that are not over. A long list may come in parts: ask again. */
  activeMatches(player: PlayerId): Promise<string[]>;
  /**
   * In one step: erases every row keyed to the player and takes their id out of their finished matches, whose ids it
   * returns. Null, with nothing changed, while the player has an active match.
   */
  erase(player: PlayerId): Promise<string[] | null>;
  /** Removes the player's sign-in. A player already removed is no error. */
  removeUser(player: PlayerId): Promise<void>;
}
