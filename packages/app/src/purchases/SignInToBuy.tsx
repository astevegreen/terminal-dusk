// The sign-in a purchase control opens (playtest, 27 Dec 2026): it says what the sign-in is for, and once the player is in
// it goes on with it. Buying opens the payment page; a gift code stands filled in, ready to redeem. Nothing here says
// what the purchase contains, or decides what is owned.
import { useContext, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import type { SignIn } from "../online/signIn.ts";
import { SignInView } from "../online/SignInView.tsx";
import { BuyButton, RestoreAndRedeem } from "./PurchaseControls.tsx";
import { PurchaseDeskContext } from "./desk.ts";
import type { SignInReason } from "./desk.ts";
import { OWNED, SIGNED_IN, SIGN_IN, SIGN_IN_AGAIN } from "./purchaseText.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function SignInToBuy({
  reason,
  signIn,
  known,
  signInRefused,
  notice,
  onBack,
  onHome,
}: Readonly<{
  reason: SignInReason;
  signIn: SignIn;
  /** What the signed-in player owns has been read: nobody is sent to pay before it is. */
  known: boolean;
  /** The server refused the sign-in when that was read, also one just made here. */
  signInRefused: boolean;
  /** What the app says about that read, such as a failure with Try again. */
  notice?: ReactNode;
  /** Back from the sign-in steps, to where the control was. */
  onBack: () => void;
  /** Home, once signed in. */
  onHome: () => void;
}>) {
  const desk = useContext(PurchaseDeskContext);
  const snapshot = useSyncExternalStore(signIn.subscribe, signIn.getSnapshot, signIn.getSnapshot);
  // A player who was already signed in when this page opened was sent here, from another screen or from this one, because
  // the server refused that sign-in: going straight on would only be refused again, so they sign out first.
  const [sentBack, setSentBack] = useState(snapshot.kind === "signedIn");
  if (sentBack && snapshot.kind !== "signedIn") setSentBack(false);
  const refused = snapshot.kind === "signedIn" && (sentBack || signInRefused);
  const { title, note } = SIGN_IN[reason.kind];
  if (snapshot.kind !== "signedIn" || refused) {
    return (
      <SignInView
        snapshot={snapshot}
        actions={signIn}
        onBack={onBack}
        title={title}
        note={note}
        alert={refused ? SIGN_IN_AGAIN : undefined}
      />
    );
  }
  const owned = desk?.owned ?? false;
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>{title}</h1>
      {notice}
      <p>{owned ? OWNED : SIGNED_IN[reason.kind]}</p>
      {!owned && reason.kind !== "redeem" && <BuyButton auto={reason.kind === "buy" && known} />}
      {!owned && desk && <p>{desk.note}</p>}
      {reason.kind !== "buy" && <RestoreAndRedeem />}
      <button type="button" style={TAP} onClick={onHome}>
        Home
      </button>
    </main>
  );
}
