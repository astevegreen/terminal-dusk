// @vitest-environment happy-dom
// The scoring walk (#777): when a new frame brings an era's scoring, the scoring card shows each region in order with its
// levels, points and track move, Next region and Skip to the end move on, a total panel follows, and Continue or
// Escape close it. A newer frame during the walk does not cut it short. Sizes and the map's fit are in
// e2e/scoringWalk.e2e.ts.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const scoring = {
  track: { end: 20, start: 0 },
  regions: [
    { region: "west", present: 2, ahead: 3, all: 5 },
    { region: "east", present: 1, ahead: 2, all: 4 },
  ],
};
const scored = (region: string, lio: number, sae: number): GameEvent => ({
  kind: "regionScored",
  visibility: "public",
  region,
  lio,
  sae,
});
const moved = (from: number, to: number): GameEvent => ({ kind: "scoreChanged", visibility: "public", from, to });
/** Two regions score: West for LIO, then East for SAE, and the track goes 0, -4, -1. */
const ERA: GameEvent[] = [scored("west", 6, 2), moved(0, -4), scored("east", 1, 4), moved(-4, -1)];

const first = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0 };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
const after = (frame: Frame, events: GameEvent[]): Frame => ({ ...frame, seq: frame.seq + 1, events });

let page: HTMLElement;
let root: Root;

const gameScreen = (frame: Frame, log: readonly string[] = []) => (
  <GameScreen
    frame={frame}
    log={log}
    era={null}
    label={cardName}
    question={cardQuestion}
    affiliation={cardAffiliation}
    points={pointsOf(fixtureRuleset)}
    onAnswer={() => {}}
    endPanels={{ onNewGame: () => {} }}
  />
);
async function show(frame: Frame, log: readonly string[] = []): Promise<void> {
  await act(async () => root.render(gameScreen(frame, log)));
}
const card = (): HTMLElement | null => page.querySelector('[data-testid="scoring-card"]');
const total = (): HTMLElement | null => page.querySelector('[data-testid="scoring-total"]');
const button = (name: string): HTMLButtonElement | undefined =>
  [...page.querySelectorAll("button")].find((b) => b.textContent === name);
const click = async (name: string): Promise<void> => {
  const target = button(name);
  if (target === undefined) throw new Error(`no ${name} button`);
  await act(async () => target.click());
};
const key = async (name: string): Promise<void> => {
  await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })));
};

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

describe("an era's scoring walks through the regions, then shows its total (#777)", () => {
  it("shows nothing for the first frame a screen sees, even one that holds scoring", async () => {
    await show(after(first(), ERA));
    expect(card()).toBeNull();
    expect(total()).toBeNull();
  });

  it("shows the first region's name, worth, each side's level, countries, battlegrounds and points, and the track's move", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    const text = card()!.textContent!;
    expect(text).toContain("Western Shore");
    expect(text).toContain("Region 1 of 2");
    expect(text).toContain("present 2, ahead 3, every battleground 5");
    expect(card()!.querySelector('[data-side="lio"]')!.textContent).toContain("6 points");
    expect(card()!.querySelector('[data-side="lio"]')!.textContent).toContain("1 of 3 countries");
    expect(card()!.querySelector('[data-side="sae"]')!.textContent).toContain("2 points");
    expect(text).toContain("moves from");
  });

  it("says the era's cap held the track back, on the region that passed it, and not without a cap (#1156)", async () => {
    const start = first();
    const capped = (maxMove: number): Frame => ({
      ...start,
      view: {
        ...start.view,
        public: { ...start.view.public, map: { ...map, scoring: { ...scoring, maxMove } } },
      },
    });
    await show(capped(3));
    await show(after(capped(3), ERA));
    expect(card()!.querySelector('[data-testid="scoring-capped"]')!.textContent).toBe("Capped at 3.");
    await click("Next region");
    await click("Show the total");
    // East's +3 brings the net back to -1, inside the cap: the total says nothing of it.
    expect(total()!.querySelector('[data-testid="scoring-capped"]')).toBeNull();
  });

  it("says the cap only while the running net is past it: a later region the other way pulls the track back inside", async () => {
    const start = first();
    const withCap = (maxMove: number): Frame => ({
      ...start,
      view: { ...start.view, public: { ...start.view.public, map: { ...map, scoring: { ...scoring, maxMove } } } },
    });
    // SAE +12 puts the track at +10 (the cap); LIO +5 then pulls it back to +7.
    const pullBack = [scored("west", 0, 12), moved(0, 10), scored("east", 5, 0), moved(10, 7)];
    await show(withCap(10));
    await show(after(withCap(10), pullBack));
    expect(card()!.querySelector('[data-testid="scoring-capped"]')!.textContent).toBe("Capped at 10.");
    await click("Next region");
    expect(card()!.querySelector('[data-testid="scoring-capped"]')).toBeNull();
    await click("Show the total");
    expect(total()!.textContent).toContain("moved from even to SAE 7");
    expect(total()!.querySelector('[data-testid="scoring-capped"]')).toBeNull();
  });

  it("says the cap on a total that really ends at it", async () => {
    const start = first();
    const withCap = (maxMove: number): Frame => ({
      ...start,
      view: { ...start.view, public: { ...start.view.public, map: { ...map, scoring: { ...scoring, maxMove } } } },
    });
    await show(withCap(10));
    await show(after(withCap(10), [scored("west", 0, 12), moved(0, 10), scored("east", 1, 0)]));
    await click("Next region");
    expect(card()!.querySelector('[data-testid="scoring-capped"]')!.textContent).toBe("Capped at 10.");
    await click("Show the total");
    expect(total()!.querySelector('[data-testid="scoring-capped"]')!.textContent).toBe("Capped at 10.");
    expect(total()!.querySelector('[data-testid="scoring-capped"]')!.getAttribute("title")).toBe(
      "Capped: the score track moves at most 10 steps in one era's scoring.",
    );
  });

  it("shows no capped line when the era's worth stays within the cap", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    expect(page.querySelector('[data-testid="scoring-capped"]')).toBeNull();
  });

  it("shows each side's own level on the card, for each region (the sides differ)", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    // West: LIO holds Alderland and leads; SAE holds nothing there.
    expect(card()!.querySelector('[data-side="lio"] .scoring-holds')!.textContent).toMatch(/^ahead, /);
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^not present, /);
    await click("Next region");
    // East: SAE holds Birchmark and leads; LIO holds nothing there.
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^ahead, /);
    expect(card()!.querySelector('[data-side="lio"] .scoring-holds')!.textContent).toMatch(/^not present, /);
  });

  it("goes to the next region by Next region, and to the total after the last", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    await click("Next region");
    expect(card()!.textContent).toContain("Eastern Reach");
    expect(card()!.querySelector('[data-side="sae"]')!.textContent).toContain("4 points");
    expect(button("Skip to the end")).toBeUndefined();
    await click("Show the total");
    expect(card()).toBeNull();
    const rows = [...total()!.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(rows).toEqual(["Western Shore62", "Eastern Reach14"]);
    expect(total()!.textContent).toContain("The score track moved from");
  });

  it("goes straight to the total on Skip to the end, and Continue closes it", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    await click("Skip to the end");
    expect(card()).toBeNull();
    expect(total()).not.toBeNull();
    await click("Continue");
    expect(total()).toBeNull();
  });

  it("answers Escape by skipping to the total, then by closing it", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    await key("Escape");
    expect(total()).not.toBeNull();
    await key("Escape");
    expect(total()).toBeNull();
    expect(card()).toBeNull();
  });

  it("shows a region Escalation has closed as closed, with the points the events give", async () => {
    const start = first();
    const closedMap = { ...start.view.public.map!, closingOrder: ["west"] };
    const pub = { ...start.view.public, map: closedMap, escalation: 3 };
    const frame = { ...start, view: { ...start.view, public: pub } };
    await show(frame);
    await show(after(frame, ERA));
    expect(card()!.querySelector(".scoring-closed")!.textContent).toBe("closed");
    expect(card()!.querySelector('[data-side="lio"]')!.textContent).toContain("6 points");
  });

  it("keeps the walk on its own region when a newer frame arrives, and does not walk the newer frame's moves", async () => {
    const start = first();
    await show(start);
    const scoringFrame = after(start, ERA);
    await show(scoringFrame);
    await click("Next region");
    const newer = after(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }]);
    const later = { ...newer, view: { ...newer.view, public: { ...newer.view.public, turn: 7 } } };
    await show(later, ["SAE passed its turn."]);
    expect(card()!.textContent).toContain("Eastern Reach");
    // Its log line is held back too, from the log drawer and the thin banner.
    expect(page.textContent).not.toContain("SAE passed its turn.");
    // The newer frame's board is not on screen yet: the strip still shows the scoring frame's turn.
    expect(page.querySelector(".strip-turn")!.textContent).not.toContain("7");
    await click("Show the total");
    expect(total()!.textContent).toContain("Western Shore");
    await click("Continue");
    expect(page.querySelector(".strip-turn")!.textContent).toContain("7");
    expect(page.textContent).toContain("SAE passed its turn.");
  });

  // The scoring frame's own decision was answerable here until #785 (owner, 2 Dec): it waits for Continue too.
  it("answers nothing until the walk ends, neither from the scoring frame nor from a newer one", async () => {
    const start = first();
    await show(start);
    const asking: Frame = {
      ...after(start, ERA),
      decision: { id: "d", side: "lio", kind: "yesNo", options: {} },
    };
    const answers: unknown[] = [];
    const draw = (frame: Frame) =>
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
            onAnswer={(value) => answers.push(value)}
          />,
        ),
      );
    await draw(asking);
    const hasAnswers = (): boolean =>
      page.querySelector('[data-testid="decision"] button, .game-banner button') !== null;
    expect(hasAnswers()).toBe(false);
    await draw(after(asking, []));
    expect(hasAnswers()).toBe(false);
    await click("Skip to the end");
    expect(hasAnswers()).toBe(false);
    await click("Continue");
    expect(hasAnswers()).toBe(true);
    expect(answers).toEqual([]);
  });

  it("reads the levels and battlegrounds of the era that scored, though the frame already shows the next era", async () => {
    const start = first();
    await show(start);
    const pub = start.view.public;
    const lists = {
      ...pub.map!,
      battlegrounds: [
        { era: "era-1", countries: ["w1"] },
        { era: "era-2", countries: [] },
      ],
    };
    const scoringFrame = after(start, ERA);
    const next = { ...scoringFrame, view: { ...scoringFrame.view, public: { ...pub, map: lists, era: "era-2" } } };
    await show(next);
    expect(card()!.querySelector('[data-side="lio"]')!.textContent).toContain("1 of 1 battleground");
    // Era 1's list makes Alderland the one battleground and LIO holds it: every battleground. Era 2's list is empty,
    // by which LIO would only be ahead, so the level too comes from the era that scored.
    expect(card()!.querySelector('[data-side="lio"] .scoring-holds')!.textContent).toMatch(
      /^holds every battleground, /,
    );
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^not present, /);
  });

  it("walks a second scoring after the first one's total is closed", async () => {
    const start = first();
    await show(start);
    const one = after(start, ERA);
    await show(one);
    await show(after(one, [scored("east", 0, 3)]));
    await click("Skip to the end");
    expect(total()!.textContent).toContain("Western Shore");
    await click("Continue");
    expect(card()!.textContent).toContain("Eastern Reach");
    expect(card()!.querySelector('[data-side="sae"]')!.textContent).toContain("3 points");
  });

  it("shows the total of a scoring that ended the game, with nothing else in its way", async () => {
    const start = first();
    await show(start);
    const over = {
      ...after(start, [scored("west", 0, 9), moved(0, 9)]),
    };
    over.view = {
      ...over.view,
      public: { ...over.view.public, status: { kind: "over", winner: "sae", reason: "trackEnd" } },
    };
    await show(over);
    const gameOver = (): Element | null => page.querySelector('[data-testid="game-over-panel"]');
    expect(card()).not.toBeNull();
    expect(gameOver()).toBeNull();
    await click("Show the total");
    expect(total()!.textContent).toContain("The score track moved from");
    expect(gameOver()).toBeNull();
    await click("Continue");
    expect(gameOver()).not.toBeNull();
  });
  it("holds a newer frame that follows the scoring frame within one act: the walk still starts on the scoring", async () => {
    const start = first();
    await show(start);
    const scoringFrame = after(start, ERA);
    const newer = after(scoringFrame, [{ kind: "playPassed", visibility: "public", side: "sae" }]);
    await act(async () => {
      // flushSync draws the scoring frame at once: two plain renders would batch, and the screen would only be given
      // the newer frame (nothing upstream of the walk keeps a frame that was never drawn).
      flushSync(() => root.render(gameScreen(scoringFrame)));
      root.render(gameScreen(newer, ["SAE passed its turn."]));
    });
    expect(card()).not.toBeNull();
    expect(page.textContent).not.toContain("SAE passed its turn.");
  });

  it("never draws the scoring frame's own end of game before the walk: no game over panel in any commit", async () => {
    const start = first();
    await show(start);
    const over = after(start, [scored("west", 0, 9), moved(0, 9)]);
    over.view = {
      ...over.view,
      public: { ...over.view.public, status: { kind: "over", winner: "sae", reason: "trackEnd" } },
    };
    // Every node a commit added, whether or not a later commit removed it again.
    const added: string[] = [];
    const note = (records: MutationRecord[]): void => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) added.push(node.outerHTML);
        }
      }
    };
    const watch = new MutationObserver(note);
    watch.observe(page, { childList: true, subtree: true });
    await show(over);
    note(watch.takeRecords());
    watch.disconnect();
    expect(added.length).toBeGreaterThan(0);
    expect(added.filter((html) => html.includes("game-over-panel"))).toEqual([]);
    expect(card()).not.toBeNull();
  });

  it("starts the keyboard on the button that moves on, for each region and for the total", async () => {
    const start = first();
    await show(start);
    await show(after(start, ERA));
    expect(document.activeElement).toBe(button("Next region"));
    await click("Next region");
    expect(document.activeElement).toBe(button("Show the total"));
    await click("Show the total");
    expect(document.activeElement).toBe(button("Continue"));
  });
});
