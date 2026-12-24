import { describe, expect, it } from "vitest";
import { announceOpen, askOpen, onAskedOpen, onOtherOpen } from "./openOne.ts";

describe("one thing open at a time, by any means (#503)", () => {
  it("closes an open panel when a card is lifted, and a lifted card when a panel opens", () => {
    const doc = new EventTarget();
    let panelClosed = 0;
    let cardDropped = 0;
    const stopPanel = onOtherOpen(doc, "panel", () => {
      panelClosed++;
    });
    const stopCard = onOtherOpen(doc, "card", () => {
      cardDropped++;
    });
    announceOpen(doc, "card");
    expect([panelClosed, cardDropped]).toEqual([1, 0]);
    announceOpen(doc, "panel");
    expect([panelClosed, cardDropped]).toEqual([1, 1]);
    stopPanel();
    stopCard();
  });
  it("closes a country's details box when a panel or a card opens, and both when a country's details open (#772)", () => {
    const doc = new EventTarget();
    const closed: string[] = [];
    const stops = (["panel", "card", "country"] as const).map((who) => onOtherOpen(doc, who, () => closed.push(who)));
    announceOpen(doc, "card");
    announceOpen(doc, "panel");
    expect(closed).toEqual(["panel", "country", "card", "country"]);
    closed.length = 0;
    announceOpen(doc, "country");
    expect(closed).toEqual(["panel", "card"]);
    for (const stop of stops) stop();
  });
  it("leaves the kind that opened alone: switching between the two panels is the panels' own business", () => {
    const doc = new EventTarget();
    let closed = 0;
    const stop = onOtherOpen(doc, "panel", () => {
      closed++;
    });
    announceOpen(doc, "panel");
    expect(closed).toBe(0);
    stop();
  });
  it("hears nothing once stopped, and ignores other events of the same name", () => {
    const doc = new EventTarget();
    let closed = 0;
    const stop = onOtherOpen(doc, "card", () => {
      closed++;
    });
    doc.dispatchEvent(new Event("td:open"));
    expect(closed).toBe(0);
    stop();
    announceOpen(doc, "panel");
    expect(closed).toBe(0);
  });
  it("opens only the explain panel that was asked for, and asking alone closes nothing (tap to explain)", () => {
    const doc = new EventTarget();
    const heard: string[] = [];
    const stops = [
      onAskedOpen(doc, "escalation", () => heard.push("escalation")),
      onAskedOpen(doc, "score", () => heard.push("score")),
      onOtherOpen(doc, "card", () => heard.push("card closed")),
    ];
    askOpen(doc, "escalation");
    announceOpen(doc, "card");
    doc.dispatchEvent(new Event("td:ask-open"));
    expect(heard).toEqual(["escalation"]);
    for (const stop of stops) stop();
    askOpen(doc, "score");
    expect(heard).toEqual(["escalation"]);
  });
});
