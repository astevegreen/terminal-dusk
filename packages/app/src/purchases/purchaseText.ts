// The words of the purchase controls (#685). No price is ever written here: the payment page shows it.
import type { PurchaseArrival, PurchaseRefusal } from "../platform/purchases.ts";
import type { SignInReason } from "./desk.ts";

/** The buy button's words, on the Full Game offer and in the account area. */
export const OFFER_BUY = "Get the Full Game";
export const RESTORE = "Restore purchase";
export const GIFT_CODE = "Redeem a gift code";
export const REDEEM = "Redeem";
/** The offer's way to the two controls above, kept folded so the offer stays small. */
export const RESTORE_OR_REDEEM = "Restore or redeem a gift code";

export const ACCOUNT_TITLE = "The Full Game";
export const OWNED = "You own the Full Game.";
export const RESTORED = "Your Full Game is restored.";
export const NOTHING_TO_RESTORE = "No purchase found on this account.";
/** Restore purchase's answer in place of that one, for a player just back from paying. */
export const NOT_HERE_YET = "The Full Game isn't on your account yet. Try again in a few minutes.";
export const REDEEMED = "Gift code redeemed.";

/** The sign-in page a purchase control opens (playtest, 27 Dec 2026): what for, never what the purchase contains. */
export const SIGN_IN: Record<SignInReason["kind"], { title: string; note: string }> = {
  buy: {
    title: OFFER_BUY,
    note: "Sign in to buy the Full Game: the purchase is kept on your account. The payment page opens after that.",
  },
  redeem: { title: GIFT_CODE, note: "Sign in first to redeem your code; it hasn't been used yet." },
  restore: { title: RESTORE, note: "Sign in to the account that has the purchase." },
};
/** The same page when the server refused a sign-in the app still held. */
export const SIGN_IN_AGAIN = "The server didn't accept your sign-in. Sign out here, then sign in again.";
/** The page once signed in. */
export const SIGNED_IN: Record<SignInReason["kind"], string> = {
  buy: "You are signed in.",
  redeem: "You are signed in. Press Redeem to use your code.",
  restore: "You are signed in.",
};

export const PURCHASE_REFUSAL: Record<PurchaseRefusal, string> = {
  notSignedIn: "The server didn't accept your sign-in. Sign out under Play online, then sign in again.",
  badCode: "That doesn't look like a gift code. Check it and try again.",
  unknownCode: "No gift code matches that. Check it and try again.",
  codeUsed: "That gift code has already been used.",
  alreadyOwned: "You already own the Full Game.",
  tooManyGuesses: "Too many tries. Wait a while and try again.",
  checkoutUnavailable: "Buying isn't available right now. Try again later.",
  tooManyRequests: "That was a lot of tries in a short time. Wait a little, then try again.",
  network: "Couldn't reach the server. Check your connection and try again.",
};

/** What the app says after a return from the payment page, while the purchase isn't there yet. The pay page comes back
 *  that way only once Paddle has completed the checkout, so the payment did go through. */
export const ARRIVAL: Record<Exclude<PurchaseArrival, "none">, string> = {
  waiting: "Your payment went through, so don't pay again. The Full Game is being added to your account…",
  late: "Your payment went through, so don't pay again. The Full Game isn't here yet: press Restore purchase.",
};
