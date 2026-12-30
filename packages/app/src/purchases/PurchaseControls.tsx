// Buying, restoring and redeeming (#685), drawn on the Full Game offer and in the account area. They only ask the
// Platform's purchases and say the answer in words; a signed-out player is taken to sign-in.
import { useContext, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { PurchaseError } from "../platform/purchases.ts";
import type { PurchaseArrival, PurchaseRefusal } from "../platform/purchases.ts";
import { PurchaseDeskContext } from "./desk.ts";
import type { PurchaseDesk } from "./desk.ts";
import * as text from "./purchaseText.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;
const PART = { flex: "1 1 240px", minWidth: 0 } as const;

type Answer = { refused: PurchaseRefusal } | "restored" | "redeemed" | null;

/** One request at a time: `busy` while it runs, then its answer. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer>(null);
  /** `signIn` opens sign-in when the request needs one. */
  const ask = async (request: () => Promise<Answer>, signIn?: () => void): Promise<void> => {
    setBusy(true);
    setAnswer(null);
    try {
      setAnswer(await request());
    } catch (error) {
      const refused = error instanceof PurchaseError ? error.code : "network";
      setAnswer({ refused });
      if (refused === "notSignedIn") signIn?.();
    } finally {
      setBusy(false);
    }
  };
  return { busy, answer, ask };
}

/** An answer in words. "Restored" says what is owned now, which may be nothing. */
function Said({ answer, desk }: Readonly<{ answer: Answer; desk: PurchaseDesk | null }>) {
  const line = useRef<HTMLParagraphElement>(null);
  // Where the offer sits in a panel that scrolls (a phone), the answer is brought into view and not left below the edge.
  useEffect(() => {
    if (answer !== null) line.current?.scrollIntoView?.({ block: "nearest" });
  }, [answer]);
  if (answer === null) return null;
  if (typeof answer === "object")
    return (
      <p role="alert" ref={line}>
        {text.PURCHASE_REFUSAL[answer.refused]}
      </p>
    );
  const notFound = desk && desk.arrival !== "none" ? text.NOT_HERE_YET : text.NOTHING_TO_RESTORE;
  const restored = desk?.owned ? text.RESTORED : notFound;
  return (
    <p ref={line}>
      <output>{answer === "restored" ? restored : text.REDEEMED}</output>
    </p>
  );
}

/** The buy button: off where the Platform sells nothing, and while a purchase just paid for is on its way, so nobody
 *  pays twice. A sign-in the server refuses is made again on the sign-in page. `auto` presses it once by itself, for a
 *  player who pressed it before signing in. */
export function BuyButton({ auto = false }: Readonly<{ auto?: boolean }>) {
  const desk = useContext(PurchaseDeskContext);
  const { busy, answer, ask } = useRequest();
  const buy = async (from: PurchaseDesk): Promise<Answer> => {
    const result = await from.purchases.unlock();
    if (result.status === "refused" && result.code !== "notSignedIn") return { refused: result.code };
    // "arriving" needs no words here: every screen with this button says so once the desk's `arrival` does.
    if (result.status === "signIn" || result.status === "refused") from.openSignIn({ kind: "buy" });
    return null;
  };
  const press = (from: PurchaseDesk): void => void ask(() => buy(from));
  const open = desk?.arrival === "none";
  const pressed = useRef(false);
  useEffect(() => {
    if (!auto || !open || desk === null || pressed.current) return;
    pressed.current = true;
    press(desk);
  }, [auto]);
  return (
    <>
      <button type="button" style={TAP} disabled={!open || busy} onClick={desk ? () => press(desk) : undefined}>
        {text.OFFER_BUY}
      </button>
      <Said answer={answer} desk={desk} />
    </>
  );
}

const restoreFrom = async ({ purchases }: PurchaseDesk): Promise<Answer> => {
  await purchases.restore();
  return "restored";
};

/** Restore purchase, and the gift code field where the Platform takes codes. Nothing where it sells nothing. */
export function RestoreAndRedeem() {
  const desk = useContext(PurchaseDeskContext);
  const { busy, answer, ask } = useRequest();
  if (!desk) return null;
  const { purchases } = desk;
  const redeem = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const field = new FormData(form).get("gift-code");
    const code = typeof field === "string" ? field : "";
    void ask(
      async () => {
        await purchases.redeemCode?.(code);
        // Not a form reset, which would bring back the code the field started with.
        const input = form.querySelector("input");
        if (input) input.value = "";
        desk.keepGiftCode("");
        return "redeemed";
      },
      () => desk.openSignIn({ kind: "redeem", code }),
    );
  };
  return (
    <div>
      <button
        type="button"
        style={TAP}
        disabled={busy}
        onClick={() =>
          void ask(
            () => restoreFrom(desk),
            () => desk.openSignIn({ kind: "restore" }),
          )
        }
      >
        {text.RESTORE}
      </button>
      {purchases.redeemCode && (
        <form onSubmit={redeem}>
          <label>
            {text.GIFT_CODE}{" "}
            <input
              type="text"
              name="gift-code"
              defaultValue={desk.giftCode}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              style={TAP}
              disabled={busy}
            />
          </label>{" "}
          <button type="submit" style={TAP} disabled={busy}>
            {text.REDEEM}
          </button>
        </form>
      )}
      <Said answer={answer} desk={desk} />
    </div>
  );
}

const Arriving = ({ arrival }: Readonly<{ arrival: Exclude<PurchaseArrival, "none"> }>) => (
  <p>
    <output>{text.ARRIVAL[arrival]}</output>
  </p>
);

/** The account area's part about the Full Game; nothing where the Platform sells nothing. */
export function AccountPurchases() {
  const desk = useContext(PurchaseDeskContext);
  if (!desk) return null;
  return (
    <section style={PART} aria-labelledby="account-full-game">
      <h2 id="account-full-game">{text.ACCOUNT_TITLE}</h2>
      {desk.owned ? (
        <p>{text.OWNED}</p>
      ) : (
        <>
          <BuyButton />
          {desk.arrival !== "none" && <Arriving arrival={desk.arrival} />}
          <p>{desk.note}</p>
        </>
      )}
      <RestoreAndRedeem />
    </section>
  );
}

/** What the app says after a return from the payment page until the purchase is there (the home screen's notice). Its
 *  Restore purchase takes a player who is signed out to sign-in, as the offer's does. */
export function PurchaseNotice({ arrival }: Readonly<{ arrival: PurchaseArrival }>) {
  const desk = useContext(PurchaseDeskContext);
  const { busy, ask } = useRequest();
  if (arrival === "none" || desk === null) return null;
  return (
    <div className={arrival === "late" ? "purchase-late" : undefined}>
      <Arriving arrival={arrival} />
      {arrival === "late" && (
        <button
          type="button"
          style={TAP}
          disabled={busy}
          onClick={() =>
            void ask(
              () => restoreFrom(desk),
              () => desk.openSignIn({ kind: "restore" }),
            )
          }
        >
          {text.RESTORE}
        </button>
      )}
    </div>
  );
}
