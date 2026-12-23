// The buyer page's stand-in for the server's shop: the `entitlement` table and the `checkout` and `redeem` functions,
// answering in the real ones' shapes (packages/server/src/checkoutHandler.ts, redeemHandler.ts). What the buyer bought
// is kept in the tab's session storage, so it outlives the trip to the pay page. The AI playtest harness's stand-in
// checkout (e2e/playtest/paddleStandIn.ts) writes it there. Test pages only: nothing here is ever built.
import type { FetchLike } from "../../src/transport/remoteHttp.ts";

/** Session storage key of the purchase record. */
export const SHOP_KEY = "standIn.purchase";

/** The purchase: what it was, and when the server knows of it (a payment's confirmation comes a little late). */
export type PurchaseRecord = { at: number; source: "paid" | "gift" };

/** The only card the stand-in checkout takes: a well-known test number, never a real card. */
export const TEST_CARD = "4242 4242 4242 4242";

/** The only gift code the stand-in knows, in the real codes' shape (packages/server/src/giftCode.ts). */
export const GIFT_CODE = "READY-SETUP-PAPER-GAMES";

type Shop = Readonly<{
  store: Pick<Storage, "getItem" | "setItem">;
  now: () => number;
  origin: string;
}>;

const answer = (status: number, body: unknown) =>
  Promise.resolve({ ok: status === 200, status, json: () => Promise.resolve(body) });
const refused = (status: number, code: string) => answer(status, { ok: false, error: { code } });

/** A typed code without its dashes and spaces, in capitals; null when it can't be a gift code. */
function plainCode(typed: unknown): string | null {
  const code = typeof typed === "string" ? typed.replaceAll(/[\s-]/g, "").toUpperCase() : "";
  return /^[2-9A-HJKMNP-Z]{20}$/.test(code) ? code : null;
}

export function shopFetch({ store, now, origin }: Shop): FetchLike {
  const bought = (): PurchaseRecord | null => {
    const kept = store.getItem(SHOP_KEY);
    const record = kept === null ? null : (JSON.parse(kept) as PurchaseRecord);
    return record !== null && record.at <= now() ? record : null;
  };
  const redeem = (body: string | undefined) => {
    const code = plainCode((JSON.parse(body ?? "{}") as { code?: unknown }).code);
    if (code === null) return refused(400, "illegalAnswer");
    if (code !== plainCode(GIFT_CODE)) return refused(404, "unknownCode");
    const record = bought();
    if (record?.source === "gift") return answer(200, { ok: true, status: "alreadyYours" });
    if (record) return refused(409, "alreadyOwned");
    store.setItem(SHOP_KEY, JSON.stringify({ at: now(), source: "gift" } satisfies PurchaseRecord));
    return answer(200, { ok: true, status: "redeemed" });
  };
  return (url, { body }) => {
    const record = bought();
    if (url.includes("/rest/v1/entitlement"))
      return answer(200, record ? [{ platform: "web", source: record.source }] : []);
    if (url.includes("/rest/v1/")) return answer(200, []);
    if (url.endsWith("/functions/v1/checkout"))
      return record ? refused(409, "alreadyOwned") : answer(200, { ok: true, url: `${origin}/pay/?_ptxn=txn_test1` });
    if (url.endsWith("/functions/v1/redeem")) return redeem(body);
    return Promise.reject(new Error("the buyer's test page has no network"));
  };
}
