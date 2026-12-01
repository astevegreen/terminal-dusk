// @vitest-environment happy-dom
// The Discard and Removed piles on the hand strip (#774; docs/design/screen-layout.md): their counts, the sheet each
// opens, how it closes and where the keyboard goes then, opening a card from a sheet, and the arrow keys along the
// strip, with the game screen mounted in a stand-in page. Sizes and taps in a real browser are in
// e2e/handPiles.e2e.ts.
import type { AnswerValue, CardId, Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { announceOpen } from "./openOne.ts";
import { baseFrame, withMap } from "./test/mapFixture.ts";

type PileName = "discard" | "removed";

const points = pointsOf(fixtureRuleset);
const rules = (card: CardId): string => `Rules of ${card}.`;

/** LIO's first test-mode frame with these two piles, asking nothing unless `decision` is given. */
function withPiles(discard: CardId[], removed: CardId[], decision: Decision | null = null): Frame {
  const frame = withMap(baseFrame());
  return { ...frame, decision, view: { ...frame.view, public: { ...frame.view.public, discard, removed } } };
}

let page: HTMLElement;
let root: Root;
const sent: AnswerValue[] = [];

async function show(frame: Frame): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={["first"]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={points}
        rules={rules}
        onAnswer={(value) => sent.push(value)}
      />,
    ),
  );
}

const found = <T extends Element = HTMLElement>(selector: string): T => {
  const element = page.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};
const pileButton = (pile: PileName): HTMLButtonElement => found(`.strip-pile[data-pile="${pile}"]`);
const sheet = (pile: PileName): HTMLElement => found(`.game-pile-sheet[data-pile="${pile}"]`);
const chips = (): HTMLButtonElement[] => [...page.querySelectorAll<HTMLButtonElement>(".strip-chip")];
const sheetCards = (pile: PileName): HTMLButtonElement[] => [
  ...sheet(pile).querySelectorAll<HTMLButtonElement>(".pile-card"),
];
/** The names of the cards a sheet lists, as it draws them. */
const listed = (pile: PileName): string[] =>
  sheetCards(pile).map((card) => card.querySelector(".strip-chip-name")?.textContent ?? "");
const lifted = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".game-lifted:not([hidden])")];

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => element.click());
};
const press = async (key: string, on: EventTarget = document.activeElement ?? document): Promise<void> => {
  await act(async () => on.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
};
/** A whole tap, as a browser reports one: the pointer goes down, then the click. */
const tap = async (element: HTMLElement): Promise<void> => {
  await act(async () => element.dispatchEvent(new Event("pointerdown", { bubbles: true })));
  await act(async () => element.click());
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  sent.length = 0;
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

describe("Discard and Removed show their counts from the frame", () => {
  it("each button has its pile's count, in sight and in its name", async () => {
    await show(withPiles(["t9", "t10"], ["t11"]));
    expect(pileButton("discard").getAttribute("aria-label")).toBe("Discard pile, 2 cards");
    expect(pileButton("discard").querySelector(".strip-pile-count")?.textContent).toBe("2");
    expect(pileButton("removed").getAttribute("aria-label")).toBe("Removed from the game, 1 card");
    expect(pileButton("removed").querySelector(".strip-pile-count")?.textContent).toBe("1");
  });

  it("an empty pile shows 0", async () => {
    await show(withPiles([], []));
    for (const pile of ["discard", "removed"] as const)
      expect(pileButton(pile).querySelector(".strip-pile-count")?.textContent).toBe("0");
  });
});

describe("each button opens a sheet of its pile's cards", () => {
  it("lists the Discard pile newest first, with each card's points and side", async () => {
    await show(withPiles(["t9", "t13"], ["t11"]));
    expect(sheet("discard").hidden).toBe(true);
    await click(pileButton("discard"));
    expect(sheet("discard").hidden).toBe(false);
    expect(pileButton("discard").getAttribute("aria-expanded")).toBe("true");
    expect(pileButton("discard").getAttribute("aria-controls")).toBe(sheet("discard").id);
    expect(listed("discard")).toEqual(["Test card 13", "Test card 9"]);
    expect(sheetCards("discard")[1]?.getAttribute("aria-label")).toBe("Test card 9, 3 points, SAE card");
    expect(sheet("discard").textContent).toContain("Discard pile (2)");
  });

  it("lists the Removed pile: the cards removed from the game, and no other", async () => {
    await show(withPiles(["t9"], ["t11", "t12"]));
    await click(pileButton("removed"));
    expect(listed("removed")).toEqual(["Test card 12", "Test card 11"]);
    expect(sheet("removed").textContent).toContain("Removed from the game (2)");
  });

  it("an empty pile's sheet says it is empty", async () => {
    await show(withPiles([], []));
    await click(pileButton("discard"));
    expect(sheet("discard").textContent).toContain("The Discard pile is empty.");
    await click(pileButton("removed"));
    expect(sheet("removed").textContent).toContain("The Removed pile is empty.");
    expect(sheetCards("removed")).toHaveLength(0);
  });

  it("shows one sheet at a time, and a second tap or Close shuts it with the keyboard on its button", async () => {
    await show(withPiles(["t9"], []));
    await click(pileButton("discard"));
    expect(document.activeElement).toBe(sheet("discard"));
    await tap(pileButton("removed"));
    expect(sheet("discard").hidden).toBe(true);
    expect(sheet("removed").hidden).toBe(false);
    await tap(pileButton("removed"));
    expect(sheet("removed").hidden).toBe(true);
    await click(pileButton("discard"));
    await click(sheet("discard").querySelector<HTMLElement>(".pile-sheet-head button")!);
    expect(sheet("discard").hidden).toBe(true);
    expect(document.activeElement).toBe(pileButton("discard"));
  });
});

describe.each(["discard", "removed"] as const)(
  "the %s sheet closes three ways, with focus back on its button",
  (pile) => {
    const open = async (): Promise<void> => {
      await show(withPiles(["t9"], ["t11"]));
      await click(pileButton(pile));
      expect(sheet(pile).hidden).toBe(false);
    };
    const expectClosed = (): void => {
      expect(sheet(pile).hidden).toBe(true);
      expect(pileButton(pile).getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(pileButton(pile));
    };

    it("Escape", async () => {
      await open();
      await press("Escape");
      expectClosed();
    });

    it("a tap outside", async () => {
      await open();
      await tap(found('[data-testid="status-bar"]'));
      expectClosed();
    });

    it.each(["card", "country"] as const)("something else opening (a %s, openOne)", async (who) => {
      await open();
      await act(async () => announceOpen(document, who));
      expectClosed();
    });

    it("but a tap on another control leaves the keyboard to that control", async () => {
      await open();
      const menu = found(".game-menu-button");
      await act(async () => menu.dispatchEvent(new Event("pointerdown", { bubbles: true })));
      await act(async () => menu.focus());
      await act(async () => menu.click());
      expect(sheet(pile).hidden).toBe(true);
      expect(document.activeElement).toBe(menu);
    });

    it.each(["keydown", "pointercancel"])(
      "and a press outside that never clicks is forgotten at a %s",
      async (next) => {
        await open();
        // A drag of the map: the pointer goes down and no click follows.
        const outside = found('[data-testid="status-bar"]');
        await act(async () => outside.dispatchEvent(new Event("pointerdown", { bubbles: true })));
        const menu = found(".game-menu-button");
        await act(async () => menu.focus());
        await act(async () => menu.dispatchEvent(new Event(next, { bubbles: true })));
        // A click with no pointer press before it, as Enter on a button gives.
        await act(async () => menu.click());
        expect(document.activeElement).toBe(menu);
      },
    );
  },
);

describe("a new decision closes an open sheet, so the decision is never under it", () => {
  it("closes it", async () => {
    await show(withPiles(["t9"], []));
    await click(pileButton("discard"));
    await show(withPiles(["t9"], [], { id: "d9", side: "lio", kind: "yesNo", options: {} }));
    expect(sheet("discard").hidden).toBe(true);
  });
});

describe("tapping a card in a sheet opens it as a hand card opens", () => {
  const open = async (): Promise<void> => {
    await show(withPiles(["t9", "t13"], []));
    await click(pileButton("discard"));
    await tap(sheetCards("discard")[1]!);
  };

  it("lifts it with its name, side and full text, and only Close; the sheet closes", async () => {
    await open();
    expect(sheet("discard").hidden).toBe(true);
    expect(lifted()).toHaveLength(1);
    const card = lifted()[0]!;
    expect(card.getAttribute("role")).toBe("dialog");
    expect(card.getAttribute("aria-label")).toBe("Test card 9");
    expect(card.dataset["side"]).toBe("sae");
    expect(card.querySelector(".hand-card-name")?.textContent).toBe("Test card 9");
    expect(card.querySelector(".hand-card-rules")?.textContent).toBe("Rules of t9.");
    // Opened outside a decision, it carries only Close (#775), which takes the keyboard.
    const buttons = [...card.querySelectorAll("button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Close"]);
    expect(document.activeElement).toBe(buttons[0]);
  });

  it("drops on its Close, with the keyboard back on the pile's button (#775)", async () => {
    await open();
    await click(lifted()[0]!.querySelector("button")!);
    expect(lifted()).toHaveLength(0);
    expect(document.activeElement).toBe(pileButton("discard"));
  });

  it("drops on Escape, with the keyboard back on the pile's button", async () => {
    await open();
    await press("Escape");
    expect(lifted()).toHaveLength(0);
    expect(document.activeElement).toBe(pileButton("discard"));
  });

  it("drops on a tap elsewhere, and when a hand card is lifted", async () => {
    await open();
    await tap(found('[data-testid="status-bar"]'));
    expect(lifted()).toHaveLength(0);
    await click(pileButton("discard"));
    await tap(sheetCards("discard")[0]!);
    await tap(chips()[0]!);
    expect(lifted()).toHaveLength(1);
    expect(lifted()[0]?.getAttribute("aria-label")).toBe("Test card 1");
  });

  it("drops by itself once it leaves the pile", async () => {
    await open();
    await show(withPiles([], []));
    expect(lifted()).toHaveLength(0);
  });
});

describe("the rival's hand shows only its size", () => {
  it("no rival card's id or name is anywhere on the page, with either sheet open", async () => {
    const frame = withPiles(["t14"], ["t15"]);
    const mine = new Set(frame.view.mine?.hand);
    const rival = ["t9", "t10", "t11", "t12", "t8", "t6"].filter((card) => !mine.has(card));
    expect(rival.length).toBeGreaterThan(3);
    await show(frame);
    expect(found('[data-testid="strip-counts"]').textContent).toContain(`Rival ${frame.view.counts.hands.sae}`);
    for (const pile of ["discard", "removed"] as const) {
      await click(pileButton(pile));
      for (const card of rival) {
        expect(page.innerHTML, card).not.toMatch(new RegExp(`\\b${card}\\b`));
        expect(page.innerHTML, card).not.toMatch(new RegExp(`${cardName(card)}(?!\\d)`));
      }
    }
  });
});

describe("the keyboard moves along the strip: its cards, then Discard and Removed", () => {
  it("moves with the arrow keys, Home and End, and only the place takes Tab", async () => {
    await show(withPiles(["t9"], []));
    const last = chips().at(-1)!;
    await act(async () => last.focus());
    await press("ArrowRight");
    expect(document.activeElement).toBe(pileButton("discard"));
    await press("ArrowRight");
    expect(document.activeElement).toBe(pileButton("removed"));
    await press("ArrowRight");
    expect(document.activeElement).toBe(pileButton("removed"));
    expect(pileButton("removed").tabIndex).toBe(0);
    expect([...chips(), pileButton("discard")].map((b) => b.tabIndex)).not.toContain(0);
    await press("Home");
    expect(document.activeElement).toBe(chips()[0]);
    await press("End");
    expect(document.activeElement).toBe(pileButton("removed"));
    await press("ArrowLeft");
    await press("ArrowLeft");
    expect(document.activeElement).toBe(last);
  });

  it("reaches the piles when the hand is empty", async () => {
    const frame = withPiles(["t9"], []);
    await show({ ...frame, view: { ...frame.view, mine: { ...frame.view.mine!, hand: [] } } });
    expect(pileButton("discard").tabIndex).toBe(0);
    await act(async () => pileButton("discard").focus());
    await press("ArrowRight");
    expect(document.activeElement).toBe(pileButton("removed"));
  });
});
