// @vitest-environment happy-dom
// What a country's choice costs or needs, on the game screen (owner, 24 Dec 2026): the mark on the glowing country, the
// words in the banner that explain it, and the same note in words in the List. The notes themselves are the host's.
import type { Decision, InfluenceEntry, PublicState } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { testScreen } from "../test/screen.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const { screen: page, render } = testScreen();

const placing: Decision = {
  id: "d1",
  side: "lio",
  kind: "placeInfluence",
  options: { points: 3, countries: ["w2", "e1"] },
};
const menu: Decision = {
  id: "d1",
  side: "lio",
  kind: "chooseAction",
  options: { points: 2, actions: ["place", "intervene"], targets: ["e1"] },
};

async function draw(decision: Decision, influence: InfluenceEntry[], more: Partial<PublicState> = {}): Promise<void> {
  const frame: Frame = withMap(baseFrame());
  const view = { ...frame.view, public: { ...frame.view.public, influence, inPlay: ["l1"], ...more } };
  await render(
    <GameScreen
      frame={{ ...frame, decision, view }}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      onAnswer={() => {}}
    />,
  );
}
const markOf = (id: string): string | null =>
  page.querySelector(`.dm-marker[data-country="${id}"] .dm-mark`)?.textContent ?? null;
const banner = (): string => page.querySelector('[data-testid="prompt"]')!.textContent;
const press = async (name: string): Promise<void> => {
  const button = [...page.querySelectorAll("button")].find((b) => b.textContent === name);
  await act(async () => button!.click());
};

describe("the notes on a country's choice", () => {
  const rivals: InfluenceEntry[] = [{ country: "e1", lio: 1, sae: 9 }];

  it("marks a country that costs 2 points with ×2, and the banner says what it means", async () => {
    await draw(placing, rivals);
    expect([markOf("e1"), markOf("w2")]).toEqual(["×2", null]);
    expect(banner()).toContain("×2 costs 2 points.");
  });

  it("says nothing of ×2 where every country costs 1", async () => {
    await draw(placing, []);
    expect([markOf("e1"), markOf("w2")]).toEqual([null, null]);
    expect(banner()).not.toContain("×2");
  });

  it("says the cost in words in the List, whose hint explains no mark", async () => {
    // Every country is in reach here, as one out of reach has a reason of its own under its name.
    await draw({ ...placing, options: { points: 3, countries: map.countries.map((c) => c.id) } }, rivals);
    await press("List");
    expect(page.querySelector(".map-pick-why")!.textContent).toBe("Costs 2 points: your rival controls it");
    expect(page.querySelectorAll(".map-pick-why")).toHaveLength(1);
    expect(banner()).not.toContain("×2");
  });

  it("names the draw an intervention needs, once it is chosen, and the banner explains it", async () => {
    await draw(menu, rivals);
    await press("Intervene");
    expect(markOf("e1")).toMatch(/^([1-9]\+|no)$/);
    // The mark that shows is the one explained, and no other (promptMarks.test.ts has every case).
    const needed = Number.parseInt(markOf("e1")!, 10);
    if (needed > 1) expect(banner()).toContain(`${needed}+ needs a draw of ${needed} or more.`);
    else expect(banner()).not.toContain("needs a draw");
    expect(banner()).not.toContain("causes a crisis");
  });

  it("warns, on the country and in the banner, of an intervention that would cause a crisis", async () => {
    const battlegrounds = [{ era: baseFrame().view.public.era ?? "era-1", countries: ["e1"] }];
    await draw(menu, rivals, { escalation: 5, map: { ...map, battlegrounds } });
    await press("Intervene");
    expect(markOf("e1")).toMatch(/^([1-9]\+|no)!$/);
    expect(page.querySelector('.dm-marker[data-country="e1"] .dm-mark')!.hasAttribute("data-crisis")).toBe(true);
    expect(banner()).toContain("! causes a crisis.");
  });
});
