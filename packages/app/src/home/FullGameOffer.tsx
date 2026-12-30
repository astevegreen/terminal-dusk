// The Full Game offer (#647, #685), which the home menu's "The Full Game" entry opens: what the purchase unlocks today,
// in a player's words, and nothing that is not built yet (docs/architecture.md, "What can players do before
// unlocking?"). No game ends with it: every game against the AI is free (owner, 27 Dec 2026). Where the Platform sells
// the game (Decision 7) the buy button works, the Platform's sentence about the purchase is shown, and Restore purchase
// and the gift code field are one tap away; elsewhere the button stays disabled.
import { useContext } from "react";
import { BuyButton, RestoreAndRedeem } from "../purchases/PurchaseControls.tsx";
import { PurchaseDeskContext } from "../purchases/desk.ts";
import { OWNED, RESTORE_OR_REDEEM } from "../purchases/purchaseText.ts";
import "./home.css";

export { OFFER_BUY } from "../purchases/purchaseText.ts";

/** The offer's heading and words. */
export const OFFER_TITLE = "The Full Game";
export const OFFER_TEXT =
  "Play up to 20 online games at once, keep up to 20 unfinished games against the AI, play ranked, keep your last 5 online replays, and save any replay to a file. Every game against the AI is free, in every era. Free players keep one unfinished game against the AI, and play one online game with a friend at a time.";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function FullGameOffer() {
  const desk = useContext(PurchaseDeskContext);
  return (
    <section className="full-game-offer" aria-label={OFFER_TITLE}>
      <h2>{OFFER_TITLE}</h2>
      <p>{OFFER_TEXT}</p>
      {/* On purpose, the offer stays open once the game is bought or a code redeemed, and says it is owned: nothing is
          left to buy then, and Back leads home. */}
      {desk?.owned ? <p>{OWNED}</p> : <BuyButton />}
      {desk && (
        <>
          {!desk.owned && <p>{desk.note}</p>}
          {/* Open when a code typed before sign-in waits in it. */}
          <details open={desk.giftCode !== ""}>
            <summary style={{ ...TAP, lineHeight: "44px", cursor: "pointer" }}>{RESTORE_OR_REDEEM}</summary>
            <RestoreAndRedeem />
          </details>
        </>
      )}
    </section>
  );
}
