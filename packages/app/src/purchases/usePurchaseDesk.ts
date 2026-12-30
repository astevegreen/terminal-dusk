// The app's purchase desk (#685): what the purchase controls on any screen are handed, and what one of them opened the
// sign-in page for. A signed-out player is taken to a sign-in page that says what for, and goes on with it
// (purchases/SignInToBuy.tsx).
import { useMemo, useState } from "react";
import type { PlatformPurchases, PurchaseArrival } from "../platform/purchases.ts";
import type { PurchaseDesk, SignInReason } from "./desk.ts";

/** Why the sign-in page is open and where Back goes from it. `times` counts the openings: each is a page of its own. */
type SignInPage = Readonly<{ reason: SignInReason; back: "home" | "offer"; times: number }>;

const FOR_BUYING: SignInPage = { reason: { kind: "buy" }, back: "home", times: 0 };

export function usePurchaseDesk({
  purchases,
  arrival,
  owned,
  screen,
  onSignIn,
}: Readonly<{
  /** Left out, nothing is sold and there is no desk. */
  purchases: PlatformPurchases | undefined;
  arrival: PurchaseArrival;
  owned: boolean;
  /** The screen shown now, which a purchase control on it opens the sign-in page from. */
  screen: string;
  /** Shows the sign-in page. */
  onSignIn: () => void;
}>) {
  const [signInFor, setSignInFor] = useState(FOR_BUYING);
  // A gift code typed before signing in: kept in memory only, until it is redeemed or the player goes home.
  const [giftCode, setGiftCode] = useState("");
  const desk = useMemo((): PurchaseDesk | null => {
    if (!purchases) return null;
    const openSignIn = (reason: SignInReason): void => {
      if (reason.kind === "redeem") setGiftCode(reason.code);
      setSignInFor((was) => {
        const from = screen === "offer" ? "offer" : "home";
        // Opened again from itself, when the server refused the sign-in just made there, it keeps its way back.
        return { reason, back: screen === "signIn" ? was.back : from, times: was.times + 1 };
      });
      onSignIn();
    };
    return {
      purchases: purchases.purchases,
      note: purchases.note,
      owned,
      arrival,
      openSignIn,
      giftCode,
      keepGiftCode: setGiftCode,
    };
  }, [purchases, arrival, owned, screen, giftCode]);
  return { desk, signInFor, forgetGiftCode: () => setGiftCode("") };
}
