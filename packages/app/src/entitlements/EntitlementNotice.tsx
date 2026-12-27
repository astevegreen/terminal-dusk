// The words about the check of what the player owns (#686), drawn on the home screen and the side picker: that it is
// running, or that it failed, with a button to try again. Nothing is drawn otherwise.
import type { EntitlementSnapshot } from "./session.ts";

export const CHECKING = "Checking whether you own the Full Game…";
/** With either sentence after it, three short lines: more would make the home panel scroll on a phone (home.e2e.ts). */
export const CHECK_FAILED = "Couldn't check if you own the Full Game.";
export const RETRY = "Try again";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function EntitlementNotice({
  state,
  known,
  onRetry,
}: Readonly<Pick<EntitlementSnapshot, "state" | "known"> & { onRetry: () => void }>) {
  if (state === "loading")
    return (
      <p>
        <output>{CHECKING}</output>
      </p>
    );
  if (state !== "failed") return null;
  return (
    <div role="alert">
      <p>
        {CHECK_FAILED} {known ? "Using the last answer." : "AI games still play."}
      </p>
      <button type="button" style={TAP} onClick={onRetry}>
        {RETRY}
      </button>
    </div>
  );
}
