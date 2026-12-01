// A card name in the log opens the card (#775): the log asks on the document, and the hand strip, which shows every
// open card, hears it. Tested with a plain EventTarget, like openOne.ts.
import { describe, expect, it } from "vitest";
import { onOtherOpen } from "./openOne.ts";
import { askOpenCard, onOpenCardAsked } from "./openCard.ts";

describe("a card name asks for its card to open", () => {
  it("passes the card, and what to do with the keyboard when it closes, to the listener", () => {
    const doc = new EventTarget();
    const heard: string[] = [];
    let back = 0;
    const stop = onOpenCardAsked(doc, (card, giveBack) => {
      heard.push(card);
      giveBack();
    });
    askOpenCard(doc, "c7", () => {
      back++;
    });
    expect(heard).toEqual(["c7"]);
    expect(back).toBe(1);
    stop();
    askOpenCard(doc, "c8", () => undefined);
    expect(heard).toEqual(["c7"]);
  });

  it("says a card opened, so an open drawer or the card in play closes first, one thing open at a time", () => {
    const doc = new EventTarget();
    const order: string[] = [];
    const stops = [
      onOtherOpen(doc, "panel", () => order.push("panel closed")),
      onOtherOpen(doc, "played", () => order.push("played folded")),
      onOtherOpen(doc, "card", () => order.push("card dropped")),
      onOpenCardAsked(doc, (card) => order.push(`${card} opened`)),
    ];
    askOpenCard(doc, "c7", () => undefined);
    expect(order).toEqual(["panel closed", "played folded", "c7 opened"]);
    for (const stop of stops) stop();
  });
});
