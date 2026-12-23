// The people the online game's testers play as (#1238, Decision (architect)): made on the computer's own server stack
// for one play, given the Full Game so they can start games, signed in, and removed with every game they were in. This
// runs in the harness's own process, the only place that holds the stack's service key: a tester's browser gets the
// stack's address and its own sign-in, as any player's does.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deleteMail, mailpitUrl, waitForCode, whyMailUnavailable } from "../../e2e-stack/mail.ts";
import { removeRun, userEmails } from "../../e2e-stack/runUsers.ts";
import { requestCode } from "../../src/transport/emailAuth.ts";
import type { Session } from "../../src/transport/emailAuth.ts";
import { HOW_TO_START, grantWeb, makeUser, stackKeys, whyUnavailable } from "../../src/transport/test/localStack.ts";
import type { FreshUser, StackKeys } from "../../src/transport/test/localStack.ts";
import { errorText } from "./protocol.ts";
import type { OnlinePlay } from "./session.ts";

const TESTER = "playtester";
const TESTER_EMAIL = new RegExp(String.raw`^${TESTER}-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}@terminal-dusk\.test$`);

/** Whether this is an address makeUser gives a tester: a fresh id, at a domain no real person's address can have. */
export const isTesterEmail = (email: string): boolean => TESTER_EMAIL.test(email);

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Refuses a server that isn't on this computer: a round makes, gives the game to and deletes accounts. */
function mustBeLocal({ url }: { url: string }): void {
  const { hostname } = new URL(url);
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
  /** Removes the sign-in file or the emails, the account, and the games and invites it had. */
  remove: () => Promise<void>;
};

/** What one way of signing in adds to a tester: how their browser gets in, and what is left to clear up after. */
type WayIn = (user: FreshUser) => { online: Omit<OnlinePlay, "stackUrl">; clear: () => Promise<void> };

/** Makes an account that owns the Full Game, for a tester or their rival. */
async function newTester(keys: StackKeys, wayIn: WayIn): Promise<Tester> {
  mustBeLocal(keys);
  const user = await makeUser(keys, TESTER);
  let clear = async (): Promise<void> => {};
  const remove = async (): Promise<void> => {
    // The account first: no more mail can be sent to it once it is gone.
    try {
      await removeRun(keys, [user.email]);
    } finally {
      await clear();
    }
  };
  try {
    await grantWeb(keys, user);
    const way = wayIn(user);
    clear = way.clear;
    return { id: user.id, email: user.email, online: { stackUrl: keys.url, ...way.online }, remove };
  } catch (error) {
    await remove();
    throw error;
  }
}

/** A tester whose browser starts signed in: their sign-in is written to `file` in `dir` for it (page.ts). */
export const signInTester = (keys: StackKeys, dir: string, file = "sign-in.json"): Promise<Tester> =>
  newTester(keys, (user) => {
    const sessionFile = join(dir, file);
    const session: Session = {
      accessToken: user.token,
      refreshToken: user.refreshToken,
      expiresAt: Date.now() + user.expiresIn * 1000,
      userId: user.id,
    };
    writeFileSync(sessionFile, JSON.stringify(session));
    return { online: { sessionFile }, clear: () => Promise.resolve(rmSync(sessionFile, { force: true })) };
  });

/** A tester who signs in on the game's own screens, with the code sent to their address (--sign-in email). */
export async function emailTester(keys: StackKeys, mailUrl: string): Promise<Tester> {
  mustBeLocal({ url: mailUrl });
  return newTester(keys, ({ email: address }) => ({
    online: { email: { address, mailUrl } },
    clear: () => deleteMail(mailUrl, address),
  }));
}

const MAIL_HOW_TO_START =
  "Sign-in emails need the auth-email function to hold LOCAL_MAIL_URL and the stack's own SEND_EMAIL_HOOK_SECRET: see " +
  "docs/playtests/README.md, Sign in by email";
const PROBE_MAIL_MS = 15_000;

/** The mail catcher's address, once a sign-in code asked for has reached it; throws with what to do when none does. */
export async function mailForOnline(keys: StackKeys, mailUrl: string = mailpitUrl(process.env)): Promise<string> {
  mustBeLocal(keys);
  mustBeLocal({ url: mailUrl });
  const why = await whyMailUnavailable(keys, mailUrl, MAIL_HOW_TO_START);
  if (why !== null) throw new Error(`testers can't sign in by email: ${why}`);
  const probe = await emailTester(keys, mailUrl);
  try {
    const asked = await requestCode({ ...keys, fetch }, probe.email);
    if (!asked.ok) throw new Error(`the server refused to send a code (${asked.error.code})`);
    await waitForCode(mailUrl, probe.email, PROBE_MAIL_MS);
    return mailUrl;
  } catch (error) {
    throw new Error(`testers can't sign in by email: ${errorText(error)}. ${MAIL_HOW_TO_START}`, { cause: error });
  } finally {
    // A failed clean-up must not hide why this one stopped. A code left in the catcher is for an account now gone.
    await probe.remove().catch(() => {});
  }
}

/**
 * Removes the testers of rounds that were stopped before they cleared up. A round still being played would lose its
 * testers too: `playtest:online` waits its turn for the stack (tools/stack-lock.mjs), so start online rounds with it.
 * `among` narrows whose accounts are looked at, for a test that runs beside others with testers of their own.
 */
export async function removeLeftovers(keys: StackKeys, among: (email: string) => boolean = () => true): Promise<void> {
  mustBeLocal(keys);
  const emails = (await userEmails(keys)).filter((email) => isTesterEmail(email) && among(email));
  if (emails.length === 0) return;
  await removeRun(keys, emails);
  // Most rounds send no mail, so a mail catcher that is not there, or not on this computer, stops nothing.
  const mailUrl = mailpitUrl(process.env);
  try {
    mustBeLocal({ url: mailUrl });
    await Promise.all(emails.map((email) => deleteMail(mailUrl, email)));
  } catch (error) {
    console.warn(`[playtest] mail of earlier testers was not cleared: ${errorText(error)}`);
  }
}
