// The invite port behind private games (docs/architecture.md, Decision 5), and an in-memory store for tests.
// An invite is a code a signed-in host shares; the second player joins with it and a match is created.
import type { Side } from "@terminal-dusk/engine";
import type { MatchDeadline, PlayerId } from "@terminal-dusk/host";
import { later } from "./later.ts";
import type { MatchWrite, MemoryStore } from "./store.ts";

/**
 * How the sides are assigned (owner decision, 21 Oct, on #162): drawn at random when the invitee joins,
 * chosen by the host (the invitee takes the other side), or chosen by the invitee when joining.
 */
export type SideMode = { mode: "random" } | { mode: "host"; hostSide: Side } | { mode: "invitee" };

/**
 * A new invite, as `createInvite` saves it. `createdAt` is the time as a whole number. `deadline` is the deadline
 * the host chose (rule and days); the match made from the invite runs on it. Without one the match has no clock.
 */
export type Invite = {
  code: string;
  host: PlayerId;
  sides: SideMode;
  createdAt: number;
  deadline?: MatchDeadline | undefined;
};

/** An invite as stored: `accepted` is null until someone joins, then holds who joined and the match made. */
export type StoredInvite = Invite & { accepted: { joiner: PlayerId; matchId: string } | null };

/** How long an invite can be joined after it is made (#1189): 7 days, in milliseconds. */
export const INVITE_LIFE_MS = 7 * 86_400_000;
/** How many open invites (made, not joined, not expired) one host can have at a time (#1189). */
export const MAX_OPEN_INVITES = 5;

/** Whether an invite made at `createdAt` can still be joined at `now`: up to, not including, 7 days later. */
export const isLive = (createdAt: number, now: number): boolean => now < createdAt + INVITE_LIFE_MS;

/**
 * `saved`: the invite was stored. `clash`: an invite (used or not) already has this code; nothing was stored.
 * `full`: the host already has `MAX_OPEN_INVITES` open invites at the new invite's time; nothing was stored.
 * `limit`: the host already has as many online games as they may; nothing was stored.
 */
export type SaveResult = "saved" | "clash" | "full" | "limit";

/**
 * `accepted`: the invite is now used and the match is stored. `unavailable`: unknown, already used, or its host is at
 * their limit in running matches; nothing stored. `limit`: the joiner is at their limit; nothing stored.
 */
export type AcceptResult = "accepted" | "unavailable" | "limit";

/** How many online games each of the two players may have at once. */
export type OnlineLimits = { joiner: number; host: number };

/**
 * `cancelled`: the open invite was the host's and is gone. `started`: someone had already joined the host's invite, so
 * nothing changed. `unavailable`: the code is unknown, expired or another player's; nothing changed.
 */
export type CancelResult = "cancelled" | "started" | "unavailable";

/** Where invites live. The Supabase adapter (a later task) and the in-memory store both implement it. */
export interface InviteStore {
  /**
   * Stores a new, unused invite. Never overwrites an existing code, used or not. Refuses a sixth open one, and any
   * while the host's online games (running matches, open invites and searches) already reach `limit`. One step.
   */
  save(invite: Invite, limit: number): Promise<SaveResult>;
  /** The invite with this code, or `null`. */
  find(code: string): Promise<StoredInvite | null>;
  /**
   * In one step: marks the unused invite `code` used by `joiner` with the id of the match in `write`, and
   * stores that match. When the invite is unknown or already used, it stores nothing. Nor does it when the joiner's
   * online games reach their limit, or the host's running matches reach theirs: the invite already holds the host's
   * place, so their invites and searches don't count here.
   */
  accept(code: string, joiner: PlayerId, write: MatchWrite, limits: OnlineLimits): Promise<AcceptResult>;
  /** The open invites of `host` at `now` (not joined, not expired), newest first. */
  openOf(host: PlayerId, now: number): Promise<StoredInvite[]>;
  /**
   * Deletes the invite `code` in one step, only while it is open at `now` and is `host`'s own. When a join and a
   * cancel meet, one of them wins: a joined invite is never deleted, and a deleted one can't be joined.
   */
  cancel(code: string, host: PlayerId, now: number): Promise<CancelResult>;
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * An `InviteStore` held in memory, storing matches in O1's `MemoryStore`. It keeps copies, so callers
 * cannot change what is stored by accident. Each call runs without a pause, so `accept` is one step.
 */
export class MemoryInviteStore implements InviteStore {
  readonly #invites = new Map<string, StoredInvite>();
  readonly #matches: MemoryStore;

  constructor(matches: MemoryStore) {
    this.#matches = matches;
    matches.countWaiting((player, now) => this.#open(player, now).length);
  }

  save(invite: Invite, limit: number): Promise<SaveResult> {
    return later((): SaveResult => {
      if (this.#matches.onlineGames(invite.host, invite.createdAt) >= limit) return "limit";
      if (this.#invites.has(invite.code)) return "clash";
      if (this.#open(invite.host, invite.createdAt).length >= MAX_OPEN_INVITES) return "full";
      this.#invites.set(invite.code, { ...copy(invite), accepted: null });
      return "saved";
    });
  }

  find(code: string): Promise<StoredInvite | null> {
    return later(() => {
      const found = this.#invites.get(code);
      return found ? copy(found) : null;
    });
  }

  accept(code: string, joiner: PlayerId, write: MatchWrite, limits: OnlineLimits): Promise<AcceptResult> {
    return later((): AcceptResult => {
      const found = this.#invites.get(code);
      if (!found || found.accepted !== null) return "unavailable";
      if (this.#matches.unfinished(found.host) >= limits.host) return "unavailable";
      if (this.#matches.onlineGames(joiner, write.record.createdAt) >= limits.joiner) return "limit";
      const matchId = write.record.matchId;
      this.#invites.set(code, { ...found, accepted: { joiner, matchId } });
      this.#matches.insert(matchId, write);
      return "accepted";
    });
  }

  openOf(host: PlayerId, now: number): Promise<StoredInvite[]> {
    return later(() =>
      this.#open(host, now)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(copy),
    );
  }

  cancel(code: string, host: PlayerId, now: number): Promise<CancelResult> {
    return later((): CancelResult => {
      const found = this.#invites.get(code);
      if (found?.host !== host) return "unavailable";
      if (found.accepted !== null) return "started";
      if (!isLive(found.createdAt, now)) return "unavailable";
      this.#invites.delete(code);
      return "cancelled";
    });
  }

  #open(host: PlayerId, now: number): StoredInvite[] {
    return [...this.#invites.values()].filter(
      (found) => found.host === host && found.accepted === null && isLive(found.createdAt, now),
    );
  }
}
