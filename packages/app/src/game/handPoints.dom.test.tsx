// @vitest-environment happy-dom
// Card buttons and the points prompt show the points a play will really give (#914): a card in the viewer's hand shows
// the points it would give if played for its points now (a modifier in force, a ready Unified command), underlined,
// with why on a hover, to a screen reader and on the open card ("Points now 1: 2, -1 Test card 9"), and its
// "Play for 1 point" button says the same number. The numbers come from the host (handPointsIn); every other card shown
// keeps its printed points.
import type { ActiveModifier, Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf, pointsReason } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { handPointsOf } from "./handPoints.ts";
import { baseFrame } from "./test/mapFixture.ts";

let page: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

const printed = pointsOf(fixtureRuleset);
const lioMinusOne = (source: string): ActiveModifier => ({
  source,
  mod: { hook: "opsValue", side: "lio", add: -1 },
  expires: { kind: "turnEnd", turn: 1 },
});
const play: Decision = {
  id: "d-play",
  side: "lio",
  kind: "playCardAs",
  options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: ["event", "points"] } },
};

/** The fixture's LIO frame with `modifiers` in force, `discard` as the Discard pile and the play waiting. */
function frameWith(modifiers: ActiveModifier[], discard: string[] = []): Frame {
  const frame = baseFrame();
  return {
    ...frame,
    decision: play,
    view: { ...frame.view, public: { ...frame.view.public, modifiers, discard } },
  };
}

/** The first card in the hand printed with 2 points or more, so a -1 leaves it above the floor. */
const cardOf = (frame: Frame): string => frame.view.mine!.hand.find((c) => (printed(c) ?? 0) >= 2)!;

describe("pointsReason", () => {
  it("names each change after the printed value: Unified command, a modifier's card, the floor", () => {
    expect(pointsReason(2, [{ kind: "unifiedCommand", add: 1 }], cardName)).toBe("2, +1 Unified command");
    expect(pointsReason(2, [{ kind: "modifier", card: "t9", add: -1 }], cardName)).toBe("2, -1 Test card 9");
    expect(
      pointsReason(
        1,
        [
          { kind: "modifier", card: "t9", add: -3 },
          { kind: "floor", add: 2 },
        ],
        cardName,
      ),
    ).toBe("1, -3 Test card 9, not below 0");
  });
});

describe("handPointsOf", () => {
  it("gives the points now and why for the viewer's hand, and the printed points with no why otherwise", () => {
    const frame = frameWith([lioMinusOne("t9")]);
    const card = cardOf(frame);
    const shown = handPointsOf(frame, printed, cardName);
    expect(shown.points?.(card)).toBe(printed(card)! - 1);
    expect(shown.why?.(card)).toBe(`${printed(card)}, -1 Test card 9`);
    const plain = handPointsOf(frameWith([]), printed, cardName);
    expect(plain.points?.(card)).toBe(printed(card));
    expect(plain.why?.(card)).toBeUndefined();
    expect(handPointsOf(frame, undefined, cardName)).toEqual({ points: undefined, why: undefined });
  });

  it("gives a spectator the printed points", () => {
    const frame = { ...frameWith([{ ...lioMinusOne("t9"), mod: { ...lioMinusOne("t9").mod, side: "both" } }]) };
    const spectator: Frame = { ...frame, viewer: "spectator" };
    const card = cardOf(frame);
    expect(handPointsOf(spectator, printed, cardName).points?.(card)).toBe(printed(card));
    expect(handPointsOf(spectator, printed, cardName).why?.(card)).toBeUndefined();
  });
});

async function draw(frame: Frame): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={printed}
        onAnswer={() => {}}
      />,
    ),
  );
}

const chipOf = (card: string): HTMLButtonElement =>
  [...page.querySelectorAll<HTMLButtonElement>(".strip-chip")].find((b) =>
    b.getAttribute("aria-label")?.startsWith(`${cardName(card)},`),
  )!;

describe("a card in the hand whose points a modifier changed", () => {
  it("shows the points now on its chip, underlined, with why on a hover and to a screen reader", async () => {
    const frame = frameWith([lioMinusOne("t9")]);
    const card = cardOf(frame);
    const now = printed(card)! - 1;
    await draw(frame);
    const points = chipOf(card).querySelector<HTMLElement>(".strip-chip-points")!;
    expect(points.textContent).toBe(String(now));
    expect(points.dataset.changed).toBe("true");
    expect(points.title).toBe(`${now}: ${printed(card)}, -1 Test card 9`);
    expect(chipOf(card).getAttribute("aria-label")).toContain(`(${printed(card)}, -1 Test card 9)`);
  });

  it("says why on the open card, and its points button gives the same number", async () => {
    const frame = frameWith([lioMinusOne("t9")]);
    const card = cardOf(frame);
    const now = printed(card)! - 1;
    await draw(frame);
    await act(async () => chipOf(card).click());
    const open = page.querySelector<HTMLElement>(".game-lifted:not([hidden])")!;
    expect(open.querySelector("[data-testid='points-why']")!.textContent).toBe(
      `Points now ${now}: ${printed(card)}, -1 Test card 9`,
    );
    expect(open.querySelector(".lifted-head .strip-chip-points")!.textContent).toBe(String(now));
    const buttons = [...open.querySelectorAll("button")].map((b) => b.textContent);
    expect(buttons).toContain(`Play for ${now} point${now === 1 ? "" : "s"}`);
  });

  it("leaves the Discard pile's cards at their printed points", async () => {
    const card = cardOf(frameWith([]));
    await draw(frameWith([lioMinusOne("t9")], [card]));
    await act(async () => page.querySelector<HTMLButtonElement>(".strip-pile")!.click());
    const inPile = page.querySelector<HTMLButtonElement>(".pile-card")!;
    expect(inPile.getAttribute("aria-label")).toBe(
      `${cardName(card)}, ${printed(card)} points, ${cardAffiliation(card) === "lio" ? "LIO" : "SAE"} card`,
    );
    expect(inPile.querySelector("[data-changed]")).toBeNull();
  });

  it("shows nothing changed when no modifier is in force", async () => {
    const frame = frameWith([]);
    const card = cardOf(frame);
    await draw(frame);
    const points = chipOf(card).querySelector<HTMLElement>(".strip-chip-points")!;
    expect(points.textContent).toBe(String(printed(card)));
    expect(points.dataset.changed).toBeUndefined();
    expect(page.querySelector("[data-testid='points-why']")).toBeNull();
  });
});

describe("the card in play's points (playtest round 5)", () => {
  /** LIO's frame with `card` in play and `decision` waiting, about spending its points. */
  const inPlay = (card: string, decision: Decision, modifiers: ActiveModifier[] = []): Frame => {
    const frame = frameWith(modifiers);
    return { ...frame, decision, view: { ...frame.view, public: { ...frame.view.public, inPlay: [card] } } };
  };
  const menu = (points: number): Decision => ({
    id: "d-menu",
    side: "lio",
    kind: "chooseAction",
    options: { points, actions: ["place", "intervene"], targets: ["e2"] },
  });
  const head = (): string => page.querySelector(".game-played .strip-chip-points")!.textContent;
  const why = (): string | undefined => page.querySelector(".game-played [data-testid='points-why']")?.textContent;

  it("are the points being spent, not the printed ones, and it says what is printed", async () => {
    const card = cardOf(frameWith([]));
    const now = printed(card)! + 1;
    await draw(inPlay(card, menu(now)));
    expect(head()).toBe(String(now));
    expect(why()).toBe(`Points now ${now}: ${printed(card)} printed on the card`);
  });

  it("count down to the points left while they are placed, and to the attempts left while realigning", async () => {
    const card = cardOf(frameWith([]));
    const options = { points: 1, countries: ["w2"] };
    await draw(inPlay(card, { id: "d-place", side: "lio", kind: "placeInfluence", options }));
    expect(head()).toBe("1");
    await draw(inPlay(card, { id: "d-re", side: "lio", kind: "realign", options: { attempts: 1, targets: ["e2"] } }));
    expect(head()).toBe("1");
  });

  it("are the printed ones with no reason when that is what is being spent", async () => {
    const card = cardOf(frameWith([]));
    await draw(inPlay(card, menu(printed(card)!)));
    expect(head()).toBe(String(printed(card)));
    expect(why()).toBeUndefined();
  });

  it("are the points it would give now, and why, while the order with the rival's event is asked", async () => {
    const card = cardOf(frameWith([]));
    const order: Decision = { id: "d-order", side: "lio", kind: "rivalEventOrder", options: {} };
    await draw(inPlay(card, order, [lioMinusOne("t9")]));
    expect(head()).toBe(String(printed(card)! - 1));
    expect(why()).toBe(`Points now ${printed(card)! - 1}: ${printed(card)}, -1 Test card 9`);
  });
});
