// @vitest-environment happy-dom
// The card face's "Full rules" control belongs to its card (agy on #944): a second card shown on the same face, with
// no close between (from the log, say), starts with its full rules closed, and the same card keeps what was opened.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CardFace } from "./cardFace.tsx";
import type { StripChip } from "./handCards.tsx";

const chip = (card: string): StripChip => ({ card, name: `Name of ${card}`, points: 2, side: "lio" });
const rules = (card: string): string => `Exact rules of ${card}.`;
const playerText = (card: string): string => `Plain words for ${card}.`;

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const show = (card: string) =>
  act(() => root.render(<CardFace chip={chip(card)} rules={rules} playerText={playerText} />));
const fullRules = () => host.querySelector<HTMLDetailsElement>("details.card-rules-full")!;

describe("Full rules belongs to the card on the face", () => {
  it("starts closed on the next card shown in the same place", () => {
    show("t1");
    fullRules().open = true;
    show("t2");
    expect(host.querySelector(".hand-card-name")?.textContent).toBe("Name of t2");
    expect(fullRules().open).toBe(false);
  });

  it("stays as the player left it while the same card shows", () => {
    show("t1");
    fullRules().open = true;
    show("t1");
    expect(fullRules().open).toBe(true);
  });
});
