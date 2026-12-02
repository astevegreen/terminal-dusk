// @vitest-environment happy-dom
// While an era's scoring walks, the thin banner waits for Continue (owner, 2 Dec, #785): the frame that scores an era
// already asks the next one's first decision, and its newest log line and a game over's result run ahead too. The walk
// itself is in scoringWalk.dom.test.tsx, the era it wears in scoringWalkEra.dom.test.tsx.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { gameOverText, pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const scoring = { track: { end: 20, start: 0 }, regions: [{ region: "west", present: 2, ahead: 3, all: 5 }] };
const ERA: GameEvent[] = [
  { kind: "regionScored", visibility: "public", region: "west", lio: 6, sae: 2 },
  { kind: "scoreChanged", visibility: "public", from: 0, to: -4 },
  { kind: "eraStarted", visibility: "public", era: "era-2", cardsAdded: 0 },
];
const yesNo: Decision = { id: "d", side: "lio", kind: "yesNo", options: {} };
const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "pass"], targets: ["e2"] },
};
type Pub = Frame["view"]["public"];

/** The frame before the scoring: nothing waits. */
const before = (): Frame => {
  const frame = withMap(baseFrame());
  const pub = { ...frame.view.public, map: { ...map, scoring }, score: 0, era: "era-1", pending: [] };
  return { ...frame, decision: null, events: [], view: { ...frame.view, public: pub } };
};
/** The frame that scores Era 1, with `pub` and the viewer's `decision` already the next era's. */
const scored = (from: Frame, decision: Decision | null, pub: Partial<Pub> = {}): Frame => ({
  ...from,
  seq: from.seq + 1,
  events: ERA,
  decision,
  view: { ...from.view, public: { ...from.view.public, era: "era-2", ...pub } },
});

const { screen: page, render, press } = testScreen();
const show = (frame: Frame, log: string[] = [], extra: { alert?: string; refusal?: string } = {}) =>
  render(
    <GameScreen
      frame={frame}
      log={log}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={pointsOf(fixtureRuleset)}
      onAnswer={() => {}}
      {...extra}
    />,
  );
const banner = (): string => page.querySelector('[data-testid="prompt"]')!.textContent;
const walking = (): boolean =>
  page.querySelector('[data-testid="scoring-card"], [data-testid="scoring-total"]') !== null;

/** What the banner says on the card, on the total, and after Continue. */
async function through(): Promise<{ card: string; total: string; after: string }> {
  expect(walking()).toBe(true);
  const card = banner();
  await press("Show the total");
  expect(walking()).toBe(true);
  const total = banner();
  await press("Continue");
  expect(walking()).toBe(false);
  return { card, total, after: banner() };
}

describe("the thin banner waits for Continue while an era's scoring walks (#785)", () => {
  it("asks the next decision only after Continue", async () => {
    const start = before();
    await show(start);
    await show(scored(start, yesNo));
    const said = await through();
    expect(said).toEqual({ card: "", total: "", after: "LIO: yes or no?" });
  });

  it.each([
    { what: "the decision card", decision: yesNo, inPlay: [], group: '[data-testid="decision"] [role="group"]' },
    { what: "the card in play", decision: menu, inPlay: ["t9"], group: ".lifted-choices" },
  ])("keeps the question as the name of $what's answers, which stay usable", async ({ decision, inPlay, group }) => {
    const start = before();
    await show(start);
    await show(scored(start, decision, { inPlay }));
    const named = (): Element[] => {
      const by = page.querySelector(group)!.getAttribute("aria-labelledby")!;
      return [...page.querySelectorAll("[id]")].filter((el) => el.id === by);
    };
    expect(banner()).toBe("");
    expect(named()).toHaveLength(1);
    expect(named()[0]!.textContent).not.toBe("");
    expect(named()[0]!.closest("[hidden]")).not.toBeNull();
    const question = named()[0]!.textContent;
    await press("Show the total");
    await press("Continue");
    expect(named()).toHaveLength(1);
    expect(named()[0]!.textContent).toBe(question);
    expect(named()[0]!.closest("[hidden]")).toBeNull();
    expect(named()[0]!.closest('[data-testid="prompt"]')).not.toBeNull();
  });

  it("names the side to wait on only after Continue", async () => {
    const start = before();
    await show(start);
    const pending = [{ id: "r", side: "sae", kind: "chooseCard" }] as unknown as Pub["pending"];
    await show(scored(start, null, { pending }));
    expect(await through()).toEqual({ card: "", total: "", after: "SAE is playing…" });
  });

  it("shows the newest log line only after Continue, as it may already name the next era", async () => {
    const start = before();
    await show(start);
    await show(scored(start, null), ["Era 2 begins."]);
    const said = await through();
    expect(said).toMatchObject({ card: "", total: "" });
    expect(said.after).toContain("Era 2 begins.");
  });

  it("stays quiet through a second scoring that waits its turn", async () => {
    const start = before();
    await show(start);
    const one = scored(start, null);
    await show(one, ["Era 2 begins."]);
    await show(scored(one, null, { era: "era-3" }), ["Era 2 begins.", "Era 3 begins."]);
    await press("Show the total");
    await press("Continue");
    const said = await through();
    expect(said).toMatchObject({ card: "", total: "" });
    expect(said.after).toContain("Era 3 begins.");
  });

  it("says a finished game's result only after Continue", async () => {
    const start = before();
    await show(start);
    const status = { kind: "over", winner: "lio", reason: "trackEnd" } as const;
    await show(scored(start, null, { status }));
    expect(await through()).toEqual({ card: "", total: "", after: gameOverText(status) });
  });

  it("still shows the page's own warning and a refused answer during the walk", async () => {
    const start = before();
    await show(start);
    await show(scored(start, yesNo), [], { alert: "The AI's answer was refused.", refusal: "not now" });
    expect(walking()).toBe(true);
    expect(banner()).toBe("The AI's answer was refused.Refused: not now");
  });
});
