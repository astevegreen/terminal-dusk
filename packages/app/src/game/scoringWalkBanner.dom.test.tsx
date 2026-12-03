// @vitest-environment happy-dom
// While an era's scoring walks, the thin banner waits for Continue (owner, 2 Dec, #785): the frame that scores an era
// already asks the next one's first decision, and its newest log line and a game over's result run ahead too. The walk
// itself is in scoringWalk.dom.test.tsx, the era it wears in scoringWalkEra.dom.test.tsx.
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { gameOverText, pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { before, isWalking, menu, scored, throughWalk, yesNo } from "./test/scoringFixture.ts";
import type { Pub } from "./test/scoringFixture.ts";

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
const walking = (): boolean => isWalking(page);
/** What the banner says on the card, on the total, and after Continue. */
const through = () => throughWalk(page, press, banner);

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
  ])(
    "has $what's answers, named by the question in the banner, only after Continue",
    async ({ decision, inPlay, group }) => {
      const start = before();
      await show(start);
      await show(scored(start, decision, { inPlay }));
      expect(banner()).toBe("");
      expect(page.querySelector(group)).toBeNull();
      await press("Show the total");
      expect(page.querySelector(group)).toBeNull();
      await press("Continue");
      const by = page.querySelector(group)!.getAttribute("aria-labelledby")!;
      const named = [...page.querySelectorAll("[id]")].filter((el) => el.id === by);
      expect(named).toHaveLength(1);
      expect(named[0]!.textContent).not.toBe("");
      expect(named[0]!.closest('[data-testid="prompt"]')).not.toBeNull();
    },
  );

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
