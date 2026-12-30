// The sign-in screen drawn from a sign-in snapshot (online/signIn.ts): the email step, the code step and the
// signed-in step, each with a Back button home. It uses no hooks, so tests can walk and press it without a
// browser. The fields are uncontrolled, so the typed code never sits in React state or in the rendered page.
import type { FormEvent, ReactNode } from "react";
import type { AuthRefusal } from "../transport/emailAuth.ts";
import type { SignIn, SignInSnapshot } from "./signIn.ts";

import { SCREEN_THEME } from "../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** Why Play online asks for a sign-in; another screen gives its own `note`. */
export const PLAY_ONLINE_NOTE =
  "Online games need an account, so that each game knows its two players and you can go on with yours later.";
/** What the address is for, above every email field (playtest, 27 Dec 2026). It has a second use, the mail about a waiting
 *  turn (the server's sweep-turn-alerts), so this never says "only for signing in". */
export const ADDRESS_USE =
  "We email you a six-digit code to sign in; there is no password. We also use the address to tell you when an online game has been waiting for your move.";

export const NOT_SET_UP = "Online play is not set up in this build.";

/** One plain message per refusal. */
export const REFUSAL_MESSAGE: Record<AuthRefusal, string> = {
  badEmail: "That email address does not look right. Check it and try again.",
  badCode: "The code is six digits. Check it and try again.",
  wrongCode: "That code is wrong or has expired. Try again, or send a new code.",
  tooManyRequests: "Too many tries. Wait a minute, then try again.",
  network: "Cannot reach the server. Check your connection and try again.",
};

/** The calls the screen makes on the sign-in session. */
export type SignInActions = Pick<SignIn, "sendCode" | "enterCode" | "resendCode" | "useOtherEmail" | "signOut">;

/** What a form's named field holds when it is submitted. */
function fieldValue(form: HTMLFormElement, name: string): string {
  const field = form.elements.namedItem(name);
  return field !== null && "value" in field && typeof field.value === "string" ? field.value : "";
}

const onSubmitted =
  (name: string, act: (value: string) => void) =>
  (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    act(fieldValue(event.currentTarget, name).trim());
  };

function Refusal({ refusal }: Readonly<{ refusal: AuthRefusal | null }>) {
  return refusal === null ? null : <p role="alert">{REFUSAL_MESSAGE[refusal]}</p>;
}

function EmailStep({ snapshot, actions }: Readonly<{ snapshot: SignInSnapshot; actions: SignInActions | null }>) {
  const off = actions === null || snapshot.busy;
  return (
    <form onSubmit={onSubmitted("email", (email) => void actions?.sendCode(email))}>
      <p>{ADDRESS_USE}</p>
      <label>
        Email address <input type="email" name="email" autoComplete="email" style={TAP} disabled={snapshot.busy} />
      </label>
      <button type="submit" style={TAP} disabled={off}>
        Send code
      </button>
      {actions === null && <p>{NOT_SET_UP}</p>}
      <Refusal refusal={snapshot.refusal} />
    </form>
  );
}

function CodeStep({
  snapshot,
  email,
  actions,
}: Readonly<{ snapshot: SignInSnapshot; email: string; actions: SignInActions }>) {
  return (
    <form onSubmit={onSubmitted("code", (code) => void actions.enterCode(code))}>
      <p>{`We sent a 6-digit code to ${email}.`}</p>
      <label>
        Code{" "}
        <input
          type="text"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          style={TAP}
          disabled={snapshot.busy}
        />
      </label>
      <button type="submit" style={TAP} disabled={snapshot.busy}>
        Sign in
      </button>
      <button type="button" style={TAP} disabled={snapshot.busy} onClick={() => void actions.resendCode()}>
        Send a new code
      </button>
      <button type="button" style={TAP} disabled={snapshot.busy} onClick={() => actions.useOtherEmail()}>
        Use a different email
      </button>
      <Refusal refusal={snapshot.refusal} />
    </form>
  );
}

function Step({ snapshot, actions }: Readonly<{ snapshot: SignInSnapshot; actions: SignInActions | null }>) {
  if (actions === null) return <EmailStep snapshot={snapshot} actions={null} />;
  switch (snapshot.kind) {
    case "loading":
      return <p>Loading…</p>;
    case "email":
      return <EmailStep snapshot={snapshot} actions={actions} />;
    case "code":
      return <CodeStep snapshot={snapshot} email={snapshot.email} actions={actions} />;
    case "signedIn":
      return (
        <>
          <p>Signed in</p>
          <button type="button" style={TAP} disabled={snapshot.busy} onClick={() => void actions.signOut()}>
            Sign out
          </button>
        </>
      );
  }
}

/**
 * The online screen for one snapshot. `actions` is null when this build has no online play set up. Another screen
 * that needs a sign-in (the home menu's Replays, buying) gives its own `title` and a `note` on why to sign in.
 */
export function SignInView({
  snapshot,
  actions,
  onBack,
  title = "Play online",
  note = PLAY_ONLINE_NOTE,
  alert,
  more,
}: Readonly<{
  snapshot: SignInSnapshot;
  actions: SignInActions | null;
  onBack: () => void;
  title?: string | undefined;
  note?: string | undefined;
  /** What went wrong before this screen, such as a sign-in the server no longer takes. */
  alert?: string | undefined;
  /** What else the screen offers with no sign-in, above Back. */
  more?: ReactNode;
}>) {
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>{title}</h1>
      {alert !== undefined && <p role="alert">{alert}</p>}
      {snapshot.kind !== "signedIn" && <p>{note}</p>}
      <Step snapshot={snapshot} actions={actions} />
      {more}
      <button type="button" style={TAP} onClick={onBack}>
        Back
      </button>
    </main>
  );
}
