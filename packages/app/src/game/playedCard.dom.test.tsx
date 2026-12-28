// @vitest-environment happy-dom
// The card in play (#775; docs/design/screen-layout.md, "Card buttons say what they do"), with the game screen
// mounted in a stand-in page: after a play the card stays open with the next decision's buttons, answered in turn;
// a tap elsewhere leaves it open, Escape folds it to its tab and the tab opens it again; "Intervene" folds it and
// lights the countries, its tab's Cancel goes back with nothing sent, and a country sends the one answer; a placing
// folds it by itself. Also the same face from the hand, the Discard and Removed sheets and in play, and its picture
// or its placeholder. Sizes, taps and the keyboard in a real browser are in e2e/cardFace.e2e.ts.
import type { AnswerValue, CardId, Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import type { CardArt } from "./cardFace.tsx";
import { FocusingGameScreen } from "./decisionFocus.tsx";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const points = pointsOf(fixtureRuleset);
const rules = (card: CardId): string => `Rules of ${card}.`;
/** Test card 9 is SAE's, played by LIO for its points: the card in play. */
const PLAYED = "t9";

/** LIO's frame on the two-region map, with `inPlay` and `decision` waiting, and these piles. */
function frameWith(
  decision: Decision | null,
  inPlay: CardId[] = [PLAYED],
  piles: Partial<Frame["view"]["public"]> = {},
) {
  const frame = withMap(baseFrame());
  return { ...frame, decision, view: { ...frame.view, public: { ...frame.view.public, inPlay, ...piles } } };
}
const order: Decision = { id: "d1", side: "lio", kind: "rivalEventOrder", options: {} };
const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "intervene", "realign", "techRace", "pass"], targets: ["e2"] },
};
const placing: Decision = { id: "d3", side: "lio", kind: "placeInfluence", options: { points: 1, countries: ["w2"] } };

const { screen: page, render } = testScreen();
const sent: AnswerValue[] = [];

async function show(frame: Frame, art?: CardArt, Screen = GameScreen): Promise<void> {
  await render(
    <Screen
      frame={frame}
      log={["first"]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={points}
      rules={rules}
      art={art}
      onAnswer={(value) => sent.push(value)}
    />,
  );
}

const card = (): HTMLElement | null => page.querySelector<HTMLElement>('[data-testid="played-card"]');
const openCard = (): HTMLElement | null => page.querySelector<HTMLElement>('[data-testid="played-card"]:not([hidden])');
const tab = (): HTMLElement | null => page.querySelector<HTMLElement>('[data-testid="played-tab"]');
const buttonTexts = (el: Element | null): string[] =>
  [...(el?.querySelectorAll("button") ?? [])].map((b) => b.textContent ?? "");
const button = (el: Element | null, text: string): HTMLButtonElement => {
  const found = [...(el?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => b.textContent === text);
  if (found === undefined) throw new Error(`no "${text}" button`);
  return found;
};
/** The countries glowing on the map: one button per choice, named by it. */
const glowing = (): string[] =>
  [...page.querySelectorAll<HTMLElement>('[data-testid="map-area"] .dm-pick')].map((b) => b.dataset["choice"] ?? "");
const decisionRegion = (): HTMLElement => page.querySelector<HTMLElement>('[data-testid="decision"]')!;

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => element.click());
};
const press = async (key: string): Promise<void> => {
  const on = document.activeElement ?? document;
  await act(async () => on.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
};
const pointerDown = async (element: Element): Promise<void> => {
  await act(async () => element.dispatchEvent(new Event("pointerdown", { bubbles: true })));
};

beforeEach(() => {
  sent.length = 0;
});

describe("the card in play answers the engine's decisions one at a time, from the same open card", () => {
  it("rivalEventOrder: Event first and Points first on the card, nothing above the hand", async () => {
    await show(frameWith(order));
    expect(openCard()?.getAttribute("aria-label")).toBe("Test card 9");
    expect(openCard()?.querySelector(".hand-card-rules")?.textContent).toBe("Rules of t9.");
    expect(buttonTexts(openCard())).toEqual(["Event first", "Points first"]);
    expect(decisionRegion().querySelectorAll("button")).toHaveLength(0);
    await click(button(openCard(), "Points first"));
    expect(sent).toEqual([{ kind: "rivalEventOrder", event: "after" }]);
  });

  it("then chooseAction on the same card: the actions it lists, named for what they do", async () => {
    await show(frameWith(order));
    await click(button(openCard(), "Event first"));
    await show(frameWith(menu));
    expect(openCard()?.getAttribute("aria-label")).toBe("Test card 9");
    expect(buttonTexts(openCard())).toEqual([
      "Place influence",
      "Intervene",
      "Realign",
      "Tech race",
      "Leave the points unspent",
    ]);
    // Before "Intervene", no country glows.
    expect(glowing()).toEqual([]);
    await click(button(openCard(), "Place influence"));
    expect(sent).toEqual([
      { kind: "rivalEventOrder", event: "before" },
      { kind: "chooseAction", action: "place" },
    ]);
  });

  it("opens straight after a hand card's points button: the hand card closes and the card in play takes the next decision", async () => {
    const play: Decision = {
      id: "d0",
      side: "lio",
      kind: "playCardAs",
      options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: [] } },
    };
    const withHand = (frame: Frame, hand: CardId[]): Frame => ({
      ...frame,
      view: { ...frame.view, mine: { ...frame.view.mine!, hand } },
    });
    await show(withHand(frameWith(play, []), [PLAYED]));
    expect(card()).toBeNull();
    await click(page.querySelector<HTMLElement>('.strip-chip[aria-label^="Test card 9,"]')!);
    const spend = [...page.querySelectorAll<HTMLButtonElement>(".game-lifted button")].find((b) =>
      b.textContent?.startsWith("Play for"),
    )!;
    expect(spend.textContent).toBe("Play for 3 points (SAE's event happens unless you tech race)");
    await click(spend);
    expect(sent).toEqual([{ kind: "playCardAs", card: PLAYED, as: "points" }]);
    // The engine moves the card from the hand to play and asks the next question about it.
    await show(withHand(frameWith(order), []));
    expect(page.querySelectorAll(".game-lifted:not(.game-played):not([hidden])")).toHaveLength(0);
    expect(openCard()?.getAttribute("aria-label")).toBe("Test card 9");
    expect(buttonTexts(openCard())).toEqual(["Event first", "Points first"]);
  });

  it("takes the keyboard: each new decision's first button on the card has the focus", async () => {
    await show(frameWith(order), undefined, FocusingGameScreen);
    expect(document.activeElement).toBe(button(openCard(), "Event first"));
    await show(frameWith(menu), undefined, FocusingGameScreen);
    expect(document.activeElement).toBe(button(openCard(), "Place influence"));
  });

  it("has no Back: no button on the card or its tab undoes an answer already sent", async () => {
    await show(frameWith(menu));
    expect(buttonTexts(openCard())).not.toContain("Back");
    expect(buttonTexts(page)).not.toContain("Back");
  });
});

describe("Intervene", () => {
  it("folds the card to its tab with Cancel and lights the countries, sending nothing", async () => {
    await show(frameWith(menu));
    await click(button(openCard(), "Intervene"));
    expect(sent).toEqual([]);
    expect(openCard()).toBeNull();
    expect(buttonTexts(tab())).toEqual(["Test card 9", "Cancel"]);
    expect(glowing()).toEqual(["Intervene in Dunmoor"]);
    expect(document.activeElement).toBe(button(tab(), "Cancel"));
  });

  it("says in the thin banner where the countries are once Intervene is tapped, and not before (#1156)", async () => {
    await show(frameWith(menu));
    const prompt = (): string => page.querySelector('[data-testid="prompt"]')?.textContent ?? "";
    expect(prompt()).not.toContain("Tap a glowing country on the map.");
    await click(button(openCard(), "Intervene"));
    expect(prompt()).toContain("Tap a glowing country on the map.");
    await click(button(tab(), "Cancel"));
    expect(prompt()).not.toContain("Tap a glowing country on the map.");
  });

  it("takes the Credibility warning away while it is on, so the map keeps its height for the tap", async () => {
    const frame = frameWith(menu);
    const pub = frame.view.public;
    const credibility = { bands: [{ from: 0, required: 1 }], gap: 1 };
    const owing = {
      ...pub,
      map: { ...pub.map!, credibility },
      playsMade: 2 * pub.playsPerTurn - 1,
      escalation: 0,
      credibility: { lio: 0, sae: 0 },
      influence: pub.map!.countries.map((c) => ({ country: c.id, lio: 1, sae: 1 })),
    };
    await show({ ...frame, view: { ...frame.view, public: owing } });
    const warning = (): Element | null => page.querySelector('[data-testid="credibility-warning"]');
    expect(warning()?.textContent).toContain("Last card:");
    await click(button(openCard(), "Intervene"));
    expect(warning()).toBeNull();
    await click(button(tab(), "Cancel"));
    expect(warning()).not.toBeNull();
  });

  it("says in List view, with the card in play shown, to tap an Intervene button in the list", async () => {
    await show(frameWith(menu));
    await click(button(openCard(), "Intervene"));
    await click(button(page.querySelector('[role="toolbar"]'), "List"));
    const prompt = page.querySelector('[data-testid="prompt"]')?.textContent ?? "";
    expect(prompt).toContain("Tap an Intervene button in the list.");
    expect(prompt).not.toContain("Tap a glowing country on the map.");
  });

  it("then Cancel goes back to the actions with nothing sent, and the countries stop glowing", async () => {
    await show(frameWith(menu));
    await click(button(openCard(), "Intervene"));
    await click(button(tab(), "Cancel"));
    expect(sent).toEqual([]);
    expect(buttonTexts(openCard())).toContain("Intervene");
    expect(document.activeElement).toBe(button(openCard(), "Place influence"));
    expect(tab()).toBeNull();
    expect(glowing()).toEqual([]);
  });

  it("then a country sends the one chooseAction answer", async () => {
    await show(frameWith(menu));
    await click(button(openCard(), "Intervene"));
    const country = page.querySelector<HTMLElement>('[data-testid="map-area"] .dm-pick')!;
    await click(country);
    expect(sent).toEqual([{ kind: "chooseAction", action: "intervene", country: "e2" }]);
  });
});

describe("the card in play stays reachable", () => {
  it("is a dialog with a name that does not hold the page: not modal, so a tap or Tab elsewhere leaves it open", async () => {
    await show(frameWith(menu));
    const dialog = openCard()!;
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-label")).toBe("Test card 9");
    expect(dialog.getAttribute("aria-modal")).toBe("false");
  });

  it("a tap elsewhere leaves it open while its decision waits", async () => {
    await show(frameWith(menu));
    await pointerDown(page.querySelector('[data-testid="map-area"]')!);
    expect(openCard()).not.toBeNull();
  });

  it("Escape folds it to a tab with its name, which takes the keyboard; a tap on the tab opens it again", async () => {
    await show(frameWith(menu));
    await press("Escape");
    expect(openCard()).toBeNull();
    const name = button(tab(), "Test card 9");
    expect(buttonTexts(tab())).toEqual(["Test card 9"]);
    expect(document.activeElement).toBe(name);
    await click(name);
    expect(openCard()).not.toBeNull();
    expect(tab()).toBeNull();
    expect(document.activeElement).toBe(button(openCard(), "Place influence"));
  });

  it("leaves the card open for an Escape another handler already took (#851)", async () => {
    await show(frameWith(menu));
    const taken = (event: KeyboardEvent): void => event.preventDefault();
    document.addEventListener("keydown", taken, true); // capture: runs before the card's listener
    try {
      const on = document.activeElement ?? document;
      const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      await act(async () => on.dispatchEvent(escape));
    } finally {
      document.removeEventListener("keydown", taken, true);
    }
    expect(openCard()).not.toBeNull();
    expect(tab()).toBeNull();
  });

  it("folds by itself when the decision asks for countries, which glow; the tab opens it to read", async () => {
    await show(frameWith(placing));
    expect(card()).not.toBeNull();
    expect(openCard()).toBeNull();
    expect(buttonTexts(tab())).toEqual(["Test card 9"]);
    expect(glowing()).toEqual(["Place in Cedaria"]);
    await click(button(tab(), "Test card 9"));
    expect(openCard()).not.toBeNull();
    // Open over a placing, a tap on the map folds it again.
    await pointerDown(page.querySelector('[data-testid="map-area"]')!);
    expect(openCard()).toBeNull();
  });

  it("is not shown when nothing is in play, nor once no decision about it waits", async () => {
    await show(frameWith(menu, []));
    expect(card()).toBeNull();
    // With nothing in play, the actions stay above the hand, as before.
    expect(buttonTexts(decisionRegion())).toContain("Place influence");
    await show(frameWith(null));
    expect(card()).toBeNull();
    expect(tab()).toBeNull();
  });
});

describe("one card face everywhere a card opens", () => {
  /** The face without its buttons: picture, points, name, side and text. */
  const faceOf = (el: Element | null): string => {
    const face = el?.querySelector(".card-face")?.cloneNode(true) as HTMLElement | undefined;
    face?.querySelectorAll(".lifted-choices, .card-close-row").forEach((b) => b.remove());
    return face?.outerHTML ?? "";
  };
  const lifted = (): HTMLElement | null =>
    page.querySelector<HTMLElement>(".game-lifted:not(.game-played):not([hidden])");

  it("is the same from the hand, the Discard sheet, the Removed sheet and in play", async () => {
    const t7 = "t7";
    // In the hand: a card opened outside a decision shows only Close.
    await show(frameWith(null, [], { discard: [t7], removed: [t7] }));
    await click(page.querySelector<HTMLElement>('.strip-chip[aria-label^="Test card 7,"]')!);
    const fromHand = faceOf(lifted());
    expect(buttonTexts(lifted())).toEqual(["Close"]);
    for (const pile of ["discard", "removed"]) {
      await click(page.querySelector<HTMLElement>(`.strip-pile[data-pile="${pile}"]`)!);
      await click(page.querySelector<HTMLElement>(`.game-pile-sheet[data-pile="${pile}"] .pile-card`)!);
      expect(faceOf(lifted()), pile).toBe(fromHand);
      expect(buttonTexts(lifted())).toEqual(["Close"]);
      await click(button(lifted(), "Close"));
    }
    await show(frameWith(order, [t7]));
    expect(faceOf(openCard())).toBe(fromHand);
    expect(fromHand).toContain("Rules of t7.");
    expect(fromHand).toContain('class="lifted-side">SAE card');
  });

  it("shows a placeholder in the card's side colour until its picture exists, then the picture", async () => {
    await show(frameWith(order));
    const placeholder = openCard()?.querySelector(".card-picture");
    expect(placeholder?.tagName).toBe("DIV");
    expect(placeholder?.classList.contains("card-picture-none")).toBe(true);
    expect(placeholder?.getAttribute("data-side")).toBe("sae");
    const fixture =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    await show(frameWith(order), (c) => (c === PLAYED ? fixture : undefined));
    const picture = openCard()?.querySelector("img.card-picture");
    expect(picture?.getAttribute("src")).toBe(fixture);
    expect(openCard()?.querySelector(".card-picture-none")).toBeNull();
  });
});
