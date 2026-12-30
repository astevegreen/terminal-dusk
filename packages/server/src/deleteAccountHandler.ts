// The HTTP side of the delete-account Edge Function (docs/architecture.md, "Accounts and purchases"; #744), as plain
// data in and out so it runs under vitest. A signed-in player deletes their own account, never anyone else's: the
// player comes from sign-in, and the body only confirms. Each active match first ends as their resignation through
// `submit`, the one write path for games, so ratings, replays and the move log follow as for any resignation. A match
// that can't be resigned is voided through the same write path (`voidMatch`): no winner, nobody rated.
// The sign-in goes last: until then a failure leaves the player able to try again, and every step is safe to repeat.
import type { PlayerId } from "@terminal-dusk/host";
import type { AccountStore } from "./accountStore.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import { jsonObject, preflight, refusal as refusalReply, reply, signedIn } from "./http.ts";
import type { Authenticate, HttpReply, HttpRequest } from "./http.ts";
import { DELETED_PLAYER } from "./matchRow.ts";
import type { KeptReplayStore } from "./replayEndStore.ts";
import { submit, voidMatch } from "./submit.ts";
import type { SubmitDeps, SubmitError } from "./submit.ts";

/** What the handler needs: `submit`'s deps, the account store, which old replays an owner keeps, sign-in, the clock and a logger (never given an id). */
export type DeleteAccountDeps = SubmitDeps & {
  accounts: AccountStore;
  ends: KeptReplayStore;
  authenticate: Authenticate;
  now: () => number;
  log?: (line: string) => void;
};

export type DeleteAccountErrorCode =
  "illegalAnswer" | "notSignedIn" | "methodNotAllowed" | "matchesNotEnded" | "storageFailed" | "internalError";

const STATUS: Record<DeleteAccountErrorCode, number> = {
  illegalAnswer: 400,
  notSignedIn: 401,
  methodNotAllowed: 405,
  matchesNotEnded: 409,
  storageFailed: 500,
  internalError: 500,
};

/** How often ending the matches and erasing is tried while other moves or new matches get in between. */
export const CLEAR_ROUNDS = 5;

/** Handles one request. It never throws: anything unexpected gives 500 `internalError`. */
export async function handleDeleteAccount(deps: DeleteAccountDeps, request: HttpRequest): Promise<HttpReply> {
  try {
    return await handle(deps, request);
  } catch {
    return refused(deps, "internalError", "Something went wrong on the server. Try again.");
  }
}

async function handle(deps: DeleteAccountDeps, request: HttpRequest): Promise<HttpReply> {
  if (request.method === "OPTIONS") return preflight();
  if (request.method !== "POST") return refused(deps, "methodNotAllowed", "Send delete requests with POST.");
  const player = await signedIn(deps.authenticate, request.authorization);
  if (player === null) return refused(deps, "notSignedIn", "Sign in to delete your account.");
  if (jsonObject(request.body)?.confirm !== true) {
    return refused(deps, "illegalAnswer", "Send a JSON object with confirm set to true.");
  }
  try {
    if (!(await clear(deps, player))) {
      return refused(deps, "matchesNotEnded", "A game could not be ended, so the account was kept. Try again.");
    }
    await deps.accounts.removeUser(player);
  } catch {
    return refused(deps, "storageFailed", "The account could not be deleted. Try again.");
  }
  await clearLeftovers(deps, player);
  log(deps, "delete-account outcome=deleted");
  return reply(200, { ok: true });
}

/**
 * Withdraws the player's searches and invites, resigns or voids their active matches and erases their rows. False when
 * a match was still active after `CLEAR_ROUNDS` rounds (its storage kept failing, say). Throws when storage fails.
 */
async function clear(deps: DeleteAccountDeps, player: PlayerId): Promise<boolean> {
  for (let round = 0; round < CLEAR_ROUNDS; round++) {
    await deps.accounts.withdraw(player); // NOSONAR: await in a loop, each round follows the last
    for (const matchId of await deps.accounts.activeMatches(player)) {
      await endMatch(deps, player, matchId); // NOSONAR: await in a loop, one match at a time
    }
    const finished = await deps.accounts.erase(player);
    if (finished === null) continue;
    await dropReplays(deps, player, finished);
    return true;
  }
  return false;
}

/**
 * Refusals that may clear by themselves, so the match is tried again next round rather than voided: a storage failure,
 * a move saved first, or a match that is gone or already over.
 */
const PASSING: ReadonlySet<SubmitError["code"]> = new Set([
  "storageFailed",
  "staleSeq",
  "matchNotFound",
  "gameOver",
  "notPlayer",
]);

/**
 * Ends one match as the player's resignation. When it can't be resigned (its ruleset is one this server no longer has,
 * or the host refuses the resignation), it is voided instead: no winner and nobody rated (the owner's decision of
 * 9 Dec 2026). Any refusal leaves the match active: `erase` then answers null, and the next round retries.
 */
async function endMatch(deps: DeleteAccountDeps, player: PlayerId, matchId: string): Promise<void> {
  const ended = await submit(deps, { matchId, player, body: { resign: true }, now: deps.now() });
  if (ended.ok) {
    if (ended.value.archive) log(deps, `delete-account match=${matchId} archive=${ended.value.archive}`);
    return;
  }
  log(deps, `delete-account match=${matchId} error=${ended.error.code}`);
  if (PASSING.has(ended.error.code)) return;
  const voided = await voidMatch(deps, { matchId, now: deps.now() });
  const outcome = voided.ok ? "voided" : `void=${voided.error.code}`;
  log(deps, `delete-account match=${matchId} ${outcome}`);
}

/**
 * Takes the player's id out of the matches' stored replays, which name both players. One the opponent keeps (they own
 * the Full Game) is stored again without it, since after a rules change it could not be rebuilt; every other is deleted,
 * and the `replay` function rebuilds it on request, now without the id. A failure is only logged: the rows are already
 * erased, clients never get a replay's player ids, and the daily clean-up deletes the file once nobody keeps it.
 * The lookup and each rewrite are tried twice; after that the file goes, as the deleted player's id must not stay.
 */
async function dropReplays(deps: DeleteAccountDeps, player: PlayerId, matchIds: string[]): Promise<void> {
  const { archives } = deps;
  if (archives === undefined || matchIds.length === 0) return;
  const rewritten = new Set<string>();
  try {
    for (const matchId of await twice(() => deps.ends.keptForOwners(matchIds))) {
      if (await withoutPlayer(archives, player, matchId)) rewritten.add(matchId); // NOSONAR: await in a loop, one file at a time
    }
  } catch {
    log(deps, "delete-account keptReplays=failed");
  }
  const rest = matchIds.filter((id) => !rewritten.has(id));
  if (rest.length === 0) return;
  try {
    await archives.remove(rest);
  } catch {
    log(deps, "delete-account replays=failed");
  }
}

/** Runs `call`, and once more when it fails. */
async function twice<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch {
    return call();
  }
}

/** Stores one replay again without the player's id: false when there is none, or it could not be read or stored. */
async function withoutPlayer(archives: ArchiveStore, player: PlayerId, matchId: string): Promise<boolean> {
  const rewrite = async (): Promise<boolean> => {
    const archive = await archives.get(matchId);
    if (archive === null) return false;
    const { lio, sae } = archive.players;
    const players = { lio: lio === player ? DELETED_PLAYER : lio, sae: sae === player ? DELETED_PLAYER : sae };
    await archives.put(matchId, { ...archive, players });
    return true;
  };
  try {
    return await twice(rewrite);
  } catch {
    return false;
  }
}

/** Clears once more for calls that were already signed in while the account went (a pairing, a redeem). */
async function clearLeftovers(deps: DeleteAccountDeps, player: PlayerId): Promise<void> {
  let cleared = false;
  try {
    cleared = await clear(deps, player);
  } catch {}
  if (!cleared) log(deps, "delete-account leftovers=failed");
}

/** A refusal, logged with its code and nothing else. */
function refused(deps: DeleteAccountDeps, code: DeleteAccountErrorCode, message: string): HttpReply {
  log(deps, `delete-account error=${code}`);
  return refusalReply(STATUS[code], code, message);
}

/** Logging never breaks a reply. */
function log(deps: DeleteAccountDeps, line: string): void {
  try {
    deps.log?.(line);
  } catch {}
}
