// @vitest-environment happy-dom
// The walk reads the era's cap from the map (ScoringWalk.tsx hands `scoring.maxMove` to scoringBatch): split from
// scoringWalk.dom.test.tsx, which is full.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const regions = [
  { region: "west", present: 2, ahead: 3, all: 5 },
  { region: "east", present: 1, ahead: 2, all: 4 },
];
const scored = (region: string, lio: number, sae: number): GameEvent => ({
  kind: "regionScored",
  visibility: "public",
  region,
  lio,
  sae,
});
const moved = (from: number, to: number): GameEvent => ({ kind: "scoreChanged", visibility: "public", from, to });

const start = (maxMove?: number): Frame => {
  const frame = withMap(baseFrame());
  const scoring = { track: { end: 20, start: 0 }, regions, ...(maxMove === undefined ? {} : { maxMove }) };
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0 };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};

let page: HTMLElement;
let root: Root;
const show = (frame: Frame) =>
  act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        onAnswer={() => {}}
        endPanels={{ onNewGame: () => {} }}
      />,
    ),
  );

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

describe("the walk hands the map's cap to the scoring batch", () => {
  // Cap 10. West moves the track 0 to 10; east is held at 10, so the step to 9 after it is Quantum Computing's.
  const events = [scored("west", 0, 11), moved(0, 10), scored("east", 1, 0), moved(10, 9)];
  const east = async (maxMove?: number): Promise<string> => {
    await show(start(maxMove));
    await show({ ...start(maxMove), seq: start(maxMove).seq + 1, events });
    const next = [...page.querySelectorAll("button")].find((b) => b.textContent === "Next region")!;
    await act(async () => next.click());
    return page.querySelector('[data-testid="scoring-card"] .scoring-move')!.textContent!;
  };

  it("a region the cap held does not take the tech race's move", async () => {
    expect(await east(10)).toBe("The score track does not move.");
  });

  it("without a cap on the map, the same events give east that move", async () => {
    expect(await east()).toContain("The score track moves from SAE 10 to SAE 9.");
  });
});
