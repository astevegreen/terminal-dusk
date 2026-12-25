// @vitest-environment happy-dom
// Prompts and panels on the game screen, mounted in a stand-in page: the List view's hint names the list's buttons
// (#1093), the lead cards and the card in play are never open together (#1091), and a spend a trigger gives is
// titled with the card that set the trigger up (#1094). Sizes in a real browser are in e2e/endPanels.e2e.ts.
import type { CardId, Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { pointsOf } from "../displayText.ts";
import { TAP_A_COUNTRY } from "../promptChoices.tsx";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const { screen: page, render } = testScreen();

const menu: Decision = {
  id: "d2",
  side: "lio",
  kind: "chooseAction",
  options: { points: 1, actions: ["place", "intervene", "realign", "techRace", "pass"], targets: ["e2"] },
};
const placing: Decision = { id: "d3", side: "lio", kind: "placeInfluence", options: { points: 1, countries: ["w2"] } };
const realign: Decision = { id: "d5", side: "lio", kind: "realign", options: { attempts: 1, targets: ["e2"] } };

function frameWith(decision: Decision | null, pub: Partial<Frame["view"]["public"]>, events: Frame["events"] = []) {
  const frame = withMap(baseFrame());
  return { ...frame, events, decision, view: { ...frame.view, public: { ...frame.view.public, ...pub } } } as Frame;
}

async function show(frame: Frame): Promise<void> {
  await render(
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      points={pointsOf(fixtureRuleset)}
      rules={(card: CardId) => `Rules of ${card}.`}
      onAnswer={() => {}}
      endPanels={{}}
    />,
  );
}

const prompt = (): string => page.querySelector('[data-testid="prompt"]')?.textContent ?? "";
const press = async (root: Element | null, text: string): Promise<void> => {
  const found = [...(root?.querySelectorAll("button") ?? [])].find((b) => b.textContent === text);
  expect(found, `a button named "${text}"`).toBeDefined();
  await act(async () => found!.click());
};

describe("the hint for countries in List view (#1093)", () => {
  it.each([
    [placing, "Tap a Place button in the list."],
    [realign, "Tap a Realign button in the list."],
  ])("names the list's buttons for a %# choice, and the map's hint on the map", async (decision, listHint) => {
    await show(frameWith(decision, { inPlay: ["t9"], playsMade: 1 }));
    expect(prompt()).toContain(TAP_A_COUNTRY);
    await press(page.querySelector('[role="toolbar"]'), "List");
    expect(prompt()).toContain(listHint);
    expect(prompt()).not.toContain(TAP_A_COUNTRY);
    await press(page.querySelector('[role="toolbar"]'), "Map");
    expect(prompt()).toContain(TAP_A_COUNTRY);
  });

  it("names the Intervene buttons when the action menu lists countries with no card in play shown", async () => {
    await show(frameWith(menu, { inPlay: [], playsMade: 1 }));
    expect(prompt()).toContain(TAP_A_COUNTRY);
    await press(page.querySelector('[role="toolbar"]'), "List");
    expect(prompt()).toContain("Tap an Intervene button in the list.");
  });
});

describe("the lead cards and the card in play are never open together (#1091)", () => {
  const revealed: GameEvent = {
    kind: "openingRevealed",
    visibility: "public",
    picks: [
      { card: "t9", by: "sae" },
      { card: "t3", by: "lio" },
    ],
  };
  const frame = (): Frame =>
    frameWith(menu, { inPlay: ["t9", "t3"], inPlayBy: ["sae", "lio"], playsMade: 0 }, [revealed]);
  const openCard = (): Element | null => page.querySelector('[data-testid="played-card"]:not([hidden])');

  it("keeps the card in play, and its tab, out of sight while the picks show, and shows it after Continue", async () => {
    await show(frame());
    const picks = page.querySelector('[data-testid="opening-panel"]');
    expect(picks).not.toBeNull();
    expect(openCard()).toBeNull();
    expect(page.querySelector('[data-testid="played-tab"]')).toBeNull();
    await press(picks, "Continue");
    expect(page.querySelector('[data-testid="opening-panel"]')).toBeNull();
    expect(openCard()?.getAttribute("aria-label")).toBe("Test card 9");
  });
});

describe("a spend a trigger gives is titled with the card that set the trigger up (#1094)", () => {
  /** A card like Golden Shield (t3) set the trigger; the rival's t9, just played, is in play. */
  const program = (source: CardId) => ({ kind: "program", steps: [], next: 0, vars: [], source }) as never;

  it("titles the panel with the trigger's card, not the card just played", async () => {
    await show(frameWith(menu, { inPlay: ["t9"], playsMade: 2, stack: [program("t3")] }));
    expect(page.querySelector('[data-testid="played-card"]')?.getAttribute("aria-label")).toBe("Test card 3");
  });

  it("still titles an ordinary spend with the card in play", async () => {
    await show(frameWith(menu, { inPlay: ["t9"], playsMade: 1, stack: [program("t9")] }));
    expect(page.querySelector('[data-testid="played-card"]')?.getAttribute("aria-label")).toBe("Test card 9");
  });
});
