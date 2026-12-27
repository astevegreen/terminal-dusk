// @vitest-environment happy-dom
// The opening-picks and game-over panels (#779), with the game screen mounted in a stand-in page. Sizes, 44 px taps,
// fitting without a scroll and the keyboard in a real browser are in e2e/endPanels.e2e.ts.
import type { CardId, GameEvent, GameStatus } from "@terminal-dusk/engine";
import { RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import type { CardPoints } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import type { EndPanelProps } from "./endPanels.tsx";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const { screen: page, render } = testScreen();
const rules = (card: CardId): string => `Rules of ${card}.`;

function frameWith(
  seq: number,
  pub: Partial<Frame["view"]["public"]> = {},
  events: GameEvent[] = [],
  decision: Frame["decision"] = null,
): Frame {
  const frame = withMap(baseFrame());
  return { ...frame, seq, events, decision, view: { ...frame.view, public: { ...frame.view.public, ...pub } } };
}
const revealed: GameEvent = {
  kind: "openingRevealed",
  visibility: "public",
  picks: [
    { card: "t9", by: "sae" },
    { card: "t3", by: "lio" },
  ],
};
const picks = (seq = 1): Frame =>
  frameWith(seq, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0 }, [revealed]);
const over = (winner: "lio" | "sae" | null, reason = "turnLimitReached"): GameStatus => ({
  kind: "over",
  winner,
  reason,
});
const scored = (region: string, lio: number, sae: number): GameEvent => ({
  kind: "regionScored",
  visibility: "public",
  region,
  lio,
  sae,
});

async function show(
  frame: Frame,
  end: EndPanelProps | "none" = {},
  points: CardPoints = pointsOf(fixtureRuleset),
): Promise<void> {
  await render(
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={points}
      rules={rules}
      endPanels={end === "none" ? undefined : end}
    />,
  );
  // An era's scoring walks before the panels show (#777): Escape skips the walk and closes its total.
  for (let i = 0; i < 3 && page.querySelector('[data-testid^="scoring-"]') !== null; i++)
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
}
const opening = (): HTMLElement | null => page.querySelector('[data-testid="opening-panel"]');
const gameOver = (): HTMLElement | null => page.querySelector('[data-testid="game-over-panel"]');
const press = async (root: Element | null, text: string): Promise<void> => {
  const found = [...(root?.querySelectorAll("button") ?? [])].find((b) => b.textContent === text);
  expect(found, `a button named "${text}"`).toBeDefined();
  await act(async () => found!.click());
};

describe("the lead cards panel", () => {
  it("shows nothing before the reveal, not even a pick's name", async () => {
    await show(frameWith(1, { inPlay: [], inPlayBy: [], playsMade: 0 }));
    expect(opening()).toBeNull();
    expect(page.textContent).not.toContain("picked");
  });

  it("shows both cards in inPlay order and says whose resolves first", async () => {
    await show(picks());
    const panel = opening()!;
    expect(panel.tagName).toBe("DIALOG");
    expect(panel.hasAttribute("open")).toBe(true);
    expect(panel.textContent).toContain("SAE's card resolves first.");
    const items = [...panel.querySelectorAll("li button")].map((b) => b.textContent);
    expect(items).toEqual(["SAE picked Test card 9", "LIO picked Test card 3"]);
  });

  it("says when both cards have the same points, so the order is not a surprise (#1256)", async () => {
    const pointsAre = (t9: number) => (card: CardId) => (card === "t9" ? t9 : 2);
    await show(picks(), {}, pointsAre(2));
    expect(opening()!.textContent).toContain("Both cards have the same points. SAE's card resolves first.");
    await show(picks(), {}, pointsAre(3));
    expect(opening()!.textContent).toContain("SAE's card resolves first.");
    expect(opening()!.textContent).not.toContain("same points");
  });

  it("opens a card whole when tapped, and goes back to the picks", async () => {
    await show(picks());
    await press(opening(), "LIO picked Test card 3");
    expect(opening()!.querySelector(".hand-card-rules")?.textContent).toBe("Rules of t3.");
    await press(opening(), "Back to the picks");
    expect(opening()!.querySelectorAll("li")).toHaveLength(2);
  });

  it("closes with Continue, and with Escape, and opens again on the next turn", async () => {
    await show(picks());
    await press(opening(), "Continue");
    expect(opening()).toBeNull();
    await show(frameWith(2, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0, turn: 2 }, [revealed]));
    expect(opening()).not.toBeNull();
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(opening()).toBeNull();
  });

  it("shows both picks when the second card had already started by the next frame, with one card left in play", async () => {
    await show(frameWith(1, { inPlay: [], inPlayBy: [], playsMade: 0 }));
    await show(frameWith(2, { inPlay: ["t3"], inPlayBy: ["lio"], playsMade: 0 }, [revealed]));
    const items = [...opening()!.querySelectorAll("li button")].map((b) => b.textContent);
    expect(items).toEqual(["SAE picked Test card 9", "LIO picked Test card 3"]);
  });

  const asked = { id: "d1", side: "lio", kind: "yesNo" } as unknown as Frame["decision"];
  const later = (seq: number, decision: Frame["decision"]): Frame =>
    frameWith(seq, { inPlay: ["t3"], inPlayBy: ["lio"], playsMade: 0 }, [], decision);

  it("stays up over later frames of the turn that ask the player nothing (the rival or the AI acting)", async () => {
    await show(picks(1));
    await show(later(2, null));
    await show(later(3, null));
    expect(opening()).not.toBeNull();
  });

  it("stays up on the reveal frame that itself asks the player something", async () => {
    await show(frameWith(1, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0 }, [revealed], asked));
    expect(opening()).not.toBeNull();
  });

  it("goes away at the first later frame of the turn that asks the player something, and stays gone", async () => {
    await show(picks(1));
    await show(later(2, asked));
    expect(opening()).toBeNull();
    await show(later(3, null));
    expect(opening()).toBeNull();
  });

  it("stays closed after Continue over later frames of the same turn, and opens again on the next turn's reveal", async () => {
    await show(picks(1));
    await press(opening(), "Continue");
    await show(later(2, null));
    expect(opening()).toBeNull();
    await show(frameWith(3, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0, turn: 2 }, [revealed]));
    expect(opening()).not.toBeNull();
  });

  it("shows no panel for a frame without the event, even with two cards in play", async () => {
    await show(frameWith(1, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0 }));
    expect(opening()).toBeNull();
  });

  it("is off for a screen that passes no end panels (a replay)", async () => {
    await show(picks(), "none");
    expect(opening()).toBeNull();
  });
});

describe("the game over panel", () => {
  it.each([
    ["LIO wins", over("lio")],
    ["SAE wins", over("sae", "trackEnd")],
    ["It is a draw", over(null, "turnLimitReached")],
  ])("%s, with its reason and the final track", async (headline, status) => {
    await show(frameWith(1, { status, score: -3 }));
    const panel = gameOver()!;
    expect(panel.querySelector(".end-headline")?.textContent).toBe(headline);
    expect(panel.textContent).toContain("Why: ");
    expect(panel.textContent).toContain("Final track: LIO +3");
  });

  it("says a crisis caused a track end, and whose crisis it was; another track end reads as before (#1092)", async () => {
    await show(frameWith(1, { status: { ...over("sae", "trackEnd"), crisis: "lio" } as GameStatus, score: 20 }));
    expect(gameOver()!.textContent).toContain("Why: a crisis LIO caused pushed the score track to its end.");
    await show(frameWith(2, { status: over("sae", "trackEnd"), score: 20 }));
    expect(gameOver()!.textContent).toContain("Why: the score track reached its end.");
  });

  it("a game voided because the opponent deleted their account says so, never a draw (owner's decision, 9 Dec 2026)", async () => {
    await show(frameWith(4, { status: over(null, VOID_REASON) }));
    const panel = gameOver()!;
    expect(panel.querySelector("h2")?.textContent).toBe("Game voided");
    expect(panel.querySelector(".end-headline")?.textContent).toBe("No winner");
    expect(panel.textContent).toContain("Why: your opponent's account was deleted.");
    expect(panel.textContent).not.toContain("draw");
  });

  it("a game voided because the rules changed says so, with no winner, loser or draw (#1106)", async () => {
    await show(frameWith(4, { status: over(null, RULES_CHANGED_REASON) }));
    const panel = gameOver()!;
    expect(panel.querySelector("h2")?.textContent).toBe("Game voided");
    expect(panel.querySelector(".end-headline")?.textContent).toBe("No winner");
    expect(panel.textContent).toContain("Why: the rules changed, so this game could not go on.");
    expect(panel.textContent).not.toContain("draw");
  });

  it("shows the last era's scoring by region when this screen saw its events", async () => {
    await show(frameWith(1, { status: { kind: "active" } }));
    await show(frameWith(2, { status: over("lio") }, [scored("east", 3, 1), scored("west", 0, 2)]));
    const rows = [...gameOver()!.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(rows).toEqual(["Eastern Reach31", "Western Shore02"]);
    expect(gameOver()!.textContent).not.toContain("No era was scored");
  });

  it("keeps the scoring over a later frame with no scoring events", async () => {
    await show(frameWith(1, { status: { kind: "active" } }));
    await show(frameWith(2, { status: { kind: "active" } }, [scored("east", 3, 1)]));
    await show(frameWith(3, { status: over("sae") }));
    expect(gameOver()!.querySelectorAll("tbody tr")).toHaveLength(1);
  });

  it("says no era was scored for a game that ended before any scoring", async () => {
    await show(frameWith(1, { status: { kind: "active" } }));
    await show(frameWith(2, { status: over("lio", "resigned") }));
    expect(gameOver()!.querySelector("table")).toBeNull();
    expect(gameOver()!.textContent).toContain("No era was scored.");
  });

  it("says nothing about scoring when the screen joined the game after its first turn (a reload)", async () => {
    await show(frameWith(5, { status: { kind: "active" }, turn: 3 }));
    await show(frameWith(6, { status: over("lio") }));
    expect(gameOver()!.textContent).not.toContain("No era was scored");
    expect(gameOver()!.querySelector("table")).toBeNull();
  });

  it("shows the rest, and nothing about scoring, for a finished game opened from a frame alone", async () => {
    await show(frameWith(9, { status: over("lio"), score: 2 }));
    expect(gameOver()!.textContent).toContain("LIO wins");
    expect(gameOver()!.querySelector("table")).toBeNull();
    expect(gameOver()!.textContent).not.toContain("No era was scored");
  });

  it("has See the replay, New game and Home, each calling its own", async () => {
    const calls = { replay: vi.fn(), newGame: vi.fn(), home: vi.fn() };
    await show(frameWith(1, { status: over("lio") }), {
      onReplay: calls.replay,
      onNewGame: calls.newGame,
      onHome: calls.home,
    });
    await press(gameOver(), "See the replay");
    await press(gameOver(), "New game");
    await press(gameOver(), "Home");
    expect([calls.replay.mock.calls.length, calls.newGame.mock.calls.length, calls.home.mock.calls.length]).toEqual([
      1, 1, 1,
    ]);
  });

  it("draws only the buttons it was given, and the offer when given one", async () => {
    await show(frameWith(1, { status: over("lio") }), { onNewGame: () => {}, offer: <p>The offer</p> });
    const names = [...gameOver()!.querySelectorAll("button")].map((b) => b.textContent);
    expect(names).toEqual(["New game"]);
    expect(gameOver()!.textContent).toContain("The offer");
  });

  it("is not there while the game runs", async () => {
    await show(frameWith(1, { status: { kind: "active" } }));
    expect(gameOver()).toBeNull();
  });
});

describe("the result shown and the replay's note (playtest, 27 Dec 2026)", () => {
  const NOTE = "The replay is gone.";
  const finished = (): Frame => frameWith(1, { status: over("lio") });

  it("says the result is on the screen once, when the panel comes up, and never while the game goes on", async () => {
    const onResultShown = vi.fn();
    await show(frameWith(1), { onResultShown });
    expect(onResultShown).not.toHaveBeenCalled();
    await show(finished(), { onResultShown });
    await show(finished(), { onResultShown });
    expect(onResultShown).toHaveBeenCalledOnce();
  });

  it("holds the word back while the last era's scoring walks", async () => {
    const onResultShown = vi.fn();
    const screenOf = (frame: Frame) => (
      <GameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={pointsOf(fixtureRuleset)}
        endPanels={{ onResultShown }}
      />
    );
    await render(screenOf(frameWith(1)));
    await render(screenOf(frameWith(2, { status: over("lio") }, [scored("europe", 3, 1)])));
    expect(page.querySelector('[data-testid^="scoring-"]')).not.toBeNull();
    expect(onResultShown).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++)
      await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(gameOver()).not.toBeNull();
    expect(onResultShown).toHaveBeenCalledOnce();
  });

  it("shows the note with See the replay, and not where there is no replay or no note", async () => {
    await show(finished(), { onReplay: () => {}, replayNote: NOTE });
    expect(gameOver()!.textContent).toContain(NOTE);
    await show(finished(), { replayNote: NOTE });
    expect(gameOver()!.textContent).not.toContain(NOTE);
  });
});
