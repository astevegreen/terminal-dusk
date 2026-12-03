// The HTTP side of the delete-account Edge Function (docs/architecture.md, "Accounts and purchases"; #744), as plain
// data in and out so it runs under vitest. A signed-in player deletes their own account, never anyone else's: the
// player comes from sign-in, and the body only confirms. Each active match first ends as their resignation through
// `submit`, the one write path for games, so ratings, replays and the move log follow as for any resignation.
// The sign-in goes last: until then a failure leaves the player able to try again, and every step is safe to repeat.
import type { PlayerId } from "@terminal-dusk/host";
import type { AccountStore } from "./accountStore.ts";
import { jsonObject, preflight, refusal as refusalReply, reply, signedIn } from "./http.ts";
import type { Authenticate, HttpReply, HttpRequest } from "./http.ts";
import { submit } from "./submit.ts";
import type { SubmitDeps } from "./submit.ts";

/** What the handler needs: `submit`'s deps, the account store, sign-in, the clock and a logger (never given an id). */
export type DeleteAccountDeps = SubmitDeps & {
  accounts: AccountStore;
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
 * Withdraws the player's searches and invites, resigns their active matches and erases their rows. False when a match
 * was still active after `CLEAR_ROUNDS` rounds (one on a ruleset this server lacks, say). Throws when storage fails.
 */
async function clear(deps: DeleteAccountDeps, player: PlayerId): Promise<boolean> {
  for (let round = 0; round < CLEAR_ROUNDS; round++) {
    await deps.accounts.withdraw(player); // NOSONAR: await in a loop, each round follows the last
    for (const matchId of await deps.accounts.activeMatches(player)) {
      // A refusal (a move came first, say) leaves the match active: `erase` then answers null, and the next round retries.
      const ended = await submit(deps, { matchId, player, body: { resign: true }, now: deps.now() }); // NOSONAR: await in a loop, one match at a time
      if (!ended.ok) log(deps, `delete-account match=${matchId} error=${ended.error.code}`);
      else if (ended.value.archive) log(deps, `delete-account match=${matchId} archive=${ended.value.archive}`);
    }
    const finished = await deps.accounts.erase(player);
    if (finished === null) continue;
    await dropReplays(deps, finished);
    return true;
  }
  return false;
}

/**
 * Deletes the matches' stored replays, which name both players; the `replay` function rebuilds one on request, now
 * without the id. A failure is only logged: the rows are already erased, and the daily clean-up deletes the files
 * within 5 days.
 */
async function dropReplays(deps: DeleteAccountDeps, matchIds: string[]): Promise<void> {
  if (deps.archives === undefined || matchIds.length === 0) return;
  try {
    await deps.archives.remove(matchIds);
  } catch {
    log(deps, "delete-account replays=failed");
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
