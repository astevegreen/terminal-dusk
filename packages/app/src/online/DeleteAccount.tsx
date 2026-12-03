// "Delete my account" on the profile screen (#744, docs/architecture.md "Accounts and purchases"): the first press only
// asks; the second calls the delete-account Edge Function, which takes the player from the token, never from the body.
// Words are placeholders until the owner writes them.
import { useState } from "react";
import { isObject, postFunction } from "./lobbyHttp.ts";
import type { LobbyEndpoint } from "./lobbyHttp.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export const DELETE_WORDS = {
  ask: "Delete my account",
  warning:
    "This deletes your account, your rating and your purchases here. It cannot be undone. " +
    "Each game you are still playing ends as your resignation. Finished games stay, shown as Deleted player.",
  yes: "Yes, delete it for good",
  no: "Keep my account",
  failed: "Your account was not deleted. Try again.",
  gameNotEnded:
    "A game could not be ended, so your account was not deleted. Your other games may already have ended. " +
    "Try again later.",
  // No reply says nothing about the server's side: the account may be gone.
  unknown: "We could not confirm that your account was deleted. Check your connection and try again.",
  // After a deletion whose reply was lost, the next try is refused like this.
  signedOut: "You are no longer signed in. If you can't sign in to your old games, your account was deleted.",
} as const;

/** How a try ended: the account is gone, or which of the failure words to show. */
export type DeleteOutcome = "deleted" | "failed" | "gameNotEnded" | "unknown" | "signedOut";

const CONFLICT = 409;
const UNAUTHORIZED = 401;

/** Asks the server to delete the signed-in player's account. It never throws. */
export async function deleteAccount(
  endpoint: LobbyEndpoint,
  accessToken: () => Promise<string | null>,
): Promise<DeleteOutcome> {
  let token: string | null;
  try {
    token = await accessToken();
  } catch {
    return "failed"; // nothing was sent
  }
  if (token === null) return "signedOut";
  const reply = await postFunction(endpoint, token, "delete-account", { confirm: true });
  if (reply === null) return "unknown";
  if (reply.status === UNAUTHORIZED) return "signedOut";
  if (reply.status === CONFLICT) return "gameNotEnded";
  if (!isObject(reply.body)) return "unknown";
  if (reply.ok && reply.body.ok === true) return "deleted";
  return reply.body.ok === false ? "failed" : "unknown";
}

export type DeleteAccountProps = {
  endpoint: LobbyEndpoint;
  accessToken: () => Promise<string | null>;
  /** The account is gone: sign out here. */
  onDeleted: () => void;
};

type Step = "closed" | "asking" | "busy" | Exclude<DeleteOutcome, "deleted">;

export function DeleteAccount({ endpoint, accessToken, onDeleted }: Readonly<DeleteAccountProps>) {
  const [step, setStep] = useState<Step>("closed");
  const confirm = async (): Promise<void> => {
    setStep("busy");
    const ended = await deleteAccount(endpoint, accessToken);
    if (ended === "deleted") onDeleted();
    else setStep(ended);
  };
  if (step === "closed") {
    return (
      <button type="button" style={TAP} onClick={() => setStep("asking")}>
        {DELETE_WORDS.ask}
      </button>
    );
  }
  const busy = step === "busy";
  return (
    <section aria-label={DELETE_WORDS.ask}>
      <p>{DELETE_WORDS.warning}</p>
      {step !== "asking" && step !== "busy" && <p role="alert">{DELETE_WORDS[step]}</p>}
      <button type="button" style={TAP} disabled={busy} onClick={() => setStep("closed")}>
        {DELETE_WORDS.no}
      </button>
      <button type="button" style={TAP} disabled={busy} onClick={() => void confirm()}>
        {DELETE_WORDS.yes}
      </button>
    </section>
  );
}
