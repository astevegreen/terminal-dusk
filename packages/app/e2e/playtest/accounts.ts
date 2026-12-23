// The people the online game's testers play as (#1238, Decision (architect)): made on the computer's own server stack
// for one play, given the Full Game so they can start games, signed in, and removed with every game they were in. This
// runs in the harness's own process, the only place that holds the stack's service key: a tester's browser gets the
// stack's address and its own sign-in, as any player's does.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { removeRun, userEmails } from "../../e2e-stack/runUsers.ts";
import type { Session } from "../../src/transport/emailAuth.ts";
import { HOW_TO_START, grantWeb, makeUser, stackKeys, whyUnavailable } from "../../src/transport/test/localStack.ts";
import type { StackKeys } from "../../src/transport/test/localStack.ts";
import type { OnlinePlay } from "./session.ts";

const TESTER = "playtester";
const TESTER_EMAIL = new RegExp(String.raw`^${TESTER}-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}@terminal-dusk\.test$`);

/** Whether this is an address makeUser gives a tester: a fresh id, at a domain no real person's address can have. */
export const isTesterEmail = (email: string): boolean => TESTER_EMAIL.test(email);

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Refuses a server that isn't on this computer: a round makes, gives the game to and deletes accounts. */
function mustBeLocal(keys: StackKeys): void {
  const { hostname } = new URL(keys.url);
  if (!LOCAL_HOSTS.has(hostname))
    throw new Error(
      `the online game is played only on this computer's own server stack, not on ${hostname}: unset SUPABASE_URL, ` +
        "SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY",
    );
}

/** The local stack's keys, once it answers; throws with how to start it when it doesn't. */
export async function stackForOnline(keys: StackKeys | null = stackKeys()): Promise<StackKeys> {
  if (keys) mustBeLocal(keys);
  const why = await whyUnavailable(keys);
  if (!keys || why !== null) throw new Error(`the online game can't be played: ${why}. ${HOW_TO_START}`);
  return keys;
}

export type Tester = {
  id: string;
  email: string;
  online: OnlinePlay;
  /** Removes the sign-in file, the account, and the games and invites it had. */
  remove: () => Promise<void>;
};

/**
 * Makes an account that owns the Full Game, for a tester or their rival, and writes its sign-in to `file` in `dir` for
 * their browser (page.ts).
 */
export async function signInTester(keys: StackKeys, dir: string, file = "sign-in.json"): Promise<Tester> {
  mustBeLocal(keys);
  const user = await makeUser(keys, TESTER);
  const sessionFile = join(dir, file);
  const remove = async (): Promise<void> => {
    rmSync(sessionFile, { force: true });
    await removeRun(keys, [user.email]);
  };
  try {
    await grantWeb(keys, user);
    const session: Session = {
      accessToken: user.token,
      refreshToken: user.refreshToken,
      expiresAt: Date.now() + user.expiresIn * 1000,
      userId: user.id,
    };
    writeFileSync(sessionFile, JSON.stringify(session));
  } catch (error) {
    await remove();
    throw error;
  }
  return { id: user.id, email: user.email, online: { stackUrl: keys.url, sessionFile }, remove };
}

/**
 * Removes the testers of rounds that were stopped before they cleared up. A round still being played would lose its
 * testers too: `playtest:online` waits its turn for the stack (tools/stack-lock.mjs), so start online rounds with it.
 */
export async function removeLeftovers(keys: StackKeys): Promise<void> {
  mustBeLocal(keys);
  const emails = (await userEmails(keys)).filter(isTesterEmail);
  if (emails.length > 0) await removeRun(keys, emails);
}
