// The Full Game offer (#647, #685): it promises only what the purchase unlocks today, many games at once, ranked,
// kept replays and replay files (owner, 27 Dec 2026), and who is offered it.
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ownsGame } from "../entitlements/owned.ts";
import { PurchaseDeskContext } from "../purchases/desk.ts";
import type { PurchaseDesk } from "../purchases/desk.ts";
import { OWNED } from "../purchases/purchaseText.ts";
import { FullGameOffer, OFFER_BUY, OFFER_TEXT, OFFER_TITLE } from "./FullGameOffer.tsx";

const web = { platform: "web", source: "checkout" } as const;

describe("who owns the Full Game", () => {
  it("nobody with no entitlements, or with none for this platform", () => {
    expect(ownsGame()).toBe(false);
    expect(ownsGame({ owned: [], platform: "web" })).toBe(false);
    expect(ownsGame({ owned: [web], platform: "steam" })).toBe(false);
  });
  it("a player with an entitlement for the platform", () => {
    expect(ownsGame({ owned: [web], platform: "web" })).toBe(true);
  });
});

describe("what the offer promises", () => {
  it("names the 20 online games, the 20 games against the AI, ranked and the replays, and says what stays free", () => {
    expect(OFFER_TEXT).toMatch(
      /^Play up to 20 online games at once, keep up to 20 unfinished games against the AI, play ranked, keep your last 5 online replays, and save any replay to a file\./,
    );
    expect(OFFER_TEXT).toContain("Every game against the AI is free, in every era");
    expect(OFFER_TEXT).toContain("Free players keep one unfinished game against the AI");
    expect(OFFER_TEXT).toContain("one online game with a friend at a time");
  });

  it("names no price, and no end after Era 1", () => {
    expect(OFFER_TEXT).not.toMatch(/[$€£]|price|Era 1|Thaw|ends/i);
  });
});

describe("the Full Game offer", () => {
  it("has its title, no placeholder label (#912), and a 44 px buy button that cannot be tapped yet", () => {
    const out = renderToString(<FullGameOffer />);
    expect(out).toContain(`<h2>${OFFER_TITLE}</h2>`);
    expect(out).not.toMatch(/placeholder/i);
    expect(out).toMatch(/<button[^>]*disabled/);
    expect(out).toContain("min-height:44px");
  });

  const offerWith = (owned: boolean, giftCode = ""): string => {
    const purchases = { unlock: vi.fn(), restore: vi.fn(), redeemCode: vi.fn() };
    const desk: PurchaseDesk = {
      purchases,
      note: "A note on the purchase.",
      owned,
      arrival: "none",
      openSignIn: () => {},
      giftCode,
      keepGiftCode: () => {},
    };
    return renderToString(
      <PurchaseDeskContext.Provider value={desk}>
        <FullGameOffer />
      </PurchaseDeskContext.Provider>,
    );
  };

  it("folds the gift code away, unless a code typed before signing in waits there", () => {
    expect(offerWith(false)).toContain("<details>");
    expect(offerWith(false, "ABCDE")).toContain('<details open="">');
    expect(offerWith(false, "ABCDE")).toContain('value="ABCDE"');
  });

  it("offers to buy until the game is owned, then says it is owned and sells nothing", () => {
    expect(offerWith(false)).toContain(OFFER_BUY);
    expect(offerWith(false)).toContain("A note on the purchase.");
    expect(offerWith(false)).not.toContain(OWNED);
    expect(offerWith(true)).toContain(OWNED);
    expect(offerWith(true)).not.toContain(OFFER_BUY);
    expect(offerWith(true)).not.toContain("A note on the purchase.");
  });
});
