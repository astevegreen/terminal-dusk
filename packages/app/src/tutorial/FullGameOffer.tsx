// The Full Game offer at the end of a free player's tutorial (#647) and of the free game against the AI (#668): the
// free game stops after Era 1's scoring, and this says the Full Game plays on, in a player's words (#912). Where the
// Platform sells the game (#685, Decision 7) the buy button works, the Platform's sentence about the purchase is shown,
// and Restore purchase and the gift code field are one tap away; elsewhere the button stays disabled.
import { useContext } from "react";
import { BuyButton, RestoreAndRedeem } from "../purchases/PurchaseControls.tsx";
import { PurchaseDeskContext } from "../purchases/desk.ts";
import { OWNED, RESTORE_OR_REDEEM } from "../purchases/purchaseText.ts";
import "./tutorial.css";

export { OFFER_BUY } from "../purchases/purchaseText.ts";

/** The offer's heading and words. */
export const OFFER_TITLE = "The Full Game";
export const OFFER_TEXT = "The free game ends after Era 1. The Full Game plays on to 2025.";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function FullGameOffer() {
  const desk = useContext(PurchaseDeskContext);
  return (
    <section className="full-game-offer" aria-label={OFFER_TITLE}>
      <h2>{OFFER_TITLE}</h2>
      <p>{OFFER_TEXT}</p>
      {/* The offer can still be on screen once the game is bought or a code redeemed: nothing is left to buy then. */}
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
