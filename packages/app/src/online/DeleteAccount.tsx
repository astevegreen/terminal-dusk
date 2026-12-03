// "Delete my account" on the profile screen (#744, docs/architecture.md "Accounts and purchases"): the first press only
// asks; the second calls the delete-account Edge Function, which takes the player from the token, never from the body.
// Words are placeholders until the owner writes them.
import { useState } from "react";
import { isObject, outcome, postFunction } from "./lobbyHttp.ts";
import type { LobbyEndpoint } from "./lobbyHttp.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export const DELETE_WORDS = {
  ask: "Delete my account",
  warning:
    "This deletes your account, your rating and your purchases here. It cannot be undone. " +
    "Each game you are still playing ends as your resignation. Finished games stay, shown as Deleted player.",
  yes: "Yes, delete it for good",
  no: "Keep my account",
  failed: "Your account was not deleted. Check your connection and try again.",
} as const;

/** Asks the server to delete the signed-in player's account: true once it did. It never throws. */
export async function deleteAccount(
  endpoint: LobbyEndpoint,
  accessToken: () => Promise<string | null>,
): Promise<boolean> {
  try {
    const token = await accessToken();
    if (token === null) return false;
    const reply = await postFunction(endpoint, token, "delete-account", { confirm: true });
    return outcome(reply, (body) => (isObject(body) && body.ok === true ? true : null)).ok;
  } catch {
    return false;
  }
}

export type DeleteAccountProps = {
  endpoint: LobbyEndpoint;
  accessToken: () => Promise<string | null>;
  /** The account is gone: sign out here. */
  onDeleted: () => void;
};

type Step = "closed" | "asking" | "busy" | "failed";

export function DeleteAccount({ endpoint, accessToken, onDeleted }: Readonly<DeleteAccountProps>) {
  const [step, setStep] = useState<Step>("closed");
  const confirm = async (): Promise<void> => {
    setStep("busy");
    if (await deleteAccount(endpoint, accessToken)) onDeleted();
    else setStep("failed");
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
      {step === "failed" && <p role="alert">{DELETE_WORDS.failed}</p>}
      <button type="button" style={TAP} disabled={busy} onClick={() => setStep("closed")}>
        {DELETE_WORDS.no}
      </button>
      <button type="button" style={TAP} disabled={busy} onClick={() => void confirm()}>
        {DELETE_WORDS.yes}
      </button>
    </section>
  );
}
