// @vitest-environment happy-dom
// A discard of two from the rival's shown hand, on the decision card (#776): marking, unmarking and Discard send one
// answer with the two cards; Discard waits for the number the decision asks for; the other side sees no card.
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import { promptProps } from "./test/promptProps.ts";
import { RivalDiscard } from "./rivalDiscard.tsx";

const decision: Decision = { id: "d1", side: "lio", kind: "discardCards", options: { from: "rivalHand", count: 2 } };
let page: HTMLElement;
let root: Root;
const sent: AnswerValue[] = [];

beforeEach(async () => {
  sent.length = 0;
  page = document.createElement("div");
  document.body.append(page);
  root = createRoot(page);
  await act(async () =>
    root.render(
      <RivalDiscard
        decision={decision}
        question="LIO: discard 2 cards from the rival's hand"
        count={2}
        cards={["x", "y", "z"]}
        label={(card) => `Card ${card}`}
        onAnswer={(value) => sent.push(value)}
      />,
    ),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
});

const chip = (name: string): HTMLButtonElement =>
  [...page.querySelectorAll<HTMLButtonElement>(".decision-chip")].find((b) => b.textContent === name)!;
const discard = (): HTMLButtonElement =>
  [...page.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "Discard")!;
const tap = (button: HTMLElement) => act(async () => button.click());

describe("a discard of two from the rival's hand", () => {
  it("sends one answer with the two marked cards, in the shown order", async () => {
    await tap(chip("Card z"));
    await tap(chip("Card x"));
    await tap(discard());
    expect(sent).toEqual([{ kind: "discardCards", cards: ["x", "z"] }]);
  });

  it("unmarks a card tapped again, and waits for the number the decision asks for", async () => {
    expect(discard().disabled).toBe(true);
    await tap(chip("Card x"));
    expect(chip("Card x").getAttribute("aria-pressed")).toBe("true");
    expect(discard().disabled).toBe(true);
    await tap(chip("Card x"));
    expect(chip("Card x").getAttribute("aria-pressed")).toBe("false");
    await tap(chip("Card y"));
    await tap(chip("Card z"));
    await tap(chip("Card x"));
    expect(chip("Card x").getAttribute("aria-pressed")).toBe("false");
    expect(discard().disabled).toBe(false);
    await tap(discard());
    expect(sent).toEqual([{ kind: "discardCards", cards: ["y", "z"] }]);
  });

  it("is drawn only for the side that answers: read-only, there is no decision card", () => {
    const readOnly = renderToString(
      <decisionPrompts.discardCards {...promptProps(decision)} known={["x", "y"]} place="banner" />,
    );
    expect(readOnly).not.toContain("decision-card");
    expect(readOnly).not.toContain("decision-chip");
  });
});
