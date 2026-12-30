// @vitest-environment happy-dom
// Tap to explain (owner, 24 Dec 2026, in chat: "Do all three"): the score track, Escalation and Credibility each open a
// small panel saying what they mean, in the numbers of the map on screen; "closed" on the map opens Escalation's; one
// panel is open at a time; and Escape closes it with the keyboard back where it was.
import type { Frame } from "@terminal-dusk/host";
import type { PublicState } from "@terminal-dusk/engine";
import { sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { acted, testScreen } from "../test/screen.ts";
import { explainCredibility, explainDeck, explainEscalation, explainScore } from "./explainText.ts";
import { quiet, screenAt } from "./movePlayer/test/moveFixture.tsx";

const { screen: page, render } = testScreen();

const sixMap = sixRegionMapConfig().setup.map!;

/** The quiet frame with Escalation at `escalation`, Credibility on, and an era scoring held to 7 steps. */
function frameAt(escalation: number): Frame {
  const base = quiet();
  const pub = base.view.public;
  const map: PublicState["map"] = {
    ...pub.map!,
    closingOrder: pub.map!.regions.slice(0, 3).map((r) => r.id),
    scoring: { ...pub.map!.scoring!, maxMove: 7 },
    credibility: {
      bands: [
        { from: 0, required: 3 },
        { from: 4, required: 0 },
      ],
      gap: 2,
    },
  };
  const next = { ...pub, map, escalation, credibility: { lio: 0, sae: 0 } };
  return { ...base, view: { ...base.view, public: next } };
}
const pubAt = (escalation: number): PublicState => frameAt(escalation).view.public;

const button = (name: string): HTMLButtonElement =>
  [...page.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label") === name)!;
const panels = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".explain-panel")];
const names = (): (string | null)[] => panels().map((p) => p.getAttribute("aria-label"));
const tap = (el: Element): Promise<void> => acted(() => (el as HTMLElement).click());

describe("the words follow the map's own numbers", () => {
  it("says how the score track is won, when it moves and what holds an era back", () => {
    const words = explainScore(pubAt(2)).join(" ");
    expect(words).toContain(`${pubAt(2).map!.scoring!.track.end} steps from the middle`);
    expect(words).toContain("scored more there; all of it together moves the marker 7 steps at most.");
  });

  it("says that cards, a crisis and Credibility move the score track too, not only the eras' scoring", () => {
    const pub = { ...pubAt(2), map: sixMap };
    expect(explainScore(pub)).toContain("Some cards, a crisis and falling short of Credibility can move it too.");
    const without = { ...sixMap };
    delete without.credibility;
    expect(explainScore({ ...pub, map: without })).toContain("Some cards and a crisis can move it too.");
  });

  it("leaves the cap out on a map without one", () => {
    const pub = pubAt(2);
    const { track, regions } = pub.map!.scoring!;
    const scoring = { track, regions };
    expect(explainScore({ ...pub, map: { ...pub.map!, scoring } }).join(" ")).not.toContain("at most");
  });

  it("names each region Escalation closes with its level, and what a crisis costs", () => {
    const words = explainEscalation({ ...pubAt(2), map: sixMap }).join(" ");
    const named = "Eastern Europe and Central Asia closes at 3, East and South Asia at 4 and Europe at 5.";
    expect(words).toContain(named);
    expect(words).toContain("the tech race can move it too");
    expect(words).toContain("At 6, the side that caused the crisis loses steps");
    expect(explainScore({ ...pubAt(2), map: sixMap }).join(" ")).toContain("the tech race breaks a tie");
  });

  it("leaves the closing levels out on a map that closes no region", () => {
    const pub = pubAt(2);
    const words = explainEscalation({ ...pub, map: { ...pub.map!, closingOrder: [] } }).join(" ");
    expect(words).not.toContain("closes at");
    expect(words).not.toContain("the tech race");
  });

  it("says what Credibility asks, what a gap costs and when nothing is owed", () => {
    const words = explainCredibility(pubAt(2)).join(" ");
    expect(words).toContain("at least 3 points on interventions");
    expect(words).toContain("or the other side gains 2 steps");
    expect(words).toContain("Escalation reaches 4");
  });

  it("names each lower amount when Credibility has more bands", () => {
    const pub = pubAt(2);
    const bands = [
      { from: 0, required: 3 },
      { from: 3, required: 2 },
      { from: 5, required: 0 },
    ];
    const words = explainCredibility({ ...pub, map: { ...pub.map!, credibility: { bands, gap: 1 } } }).join(" ");
    expect(words).toContain("at least 3 points on interventions (2 once Escalation reaches 3)");
    expect(words).toContain("the other side gains 1 step on");
  });

  it("says what a number deck is for, and when the World deck stands in", () => {
    expect(explainDeck("lio")).toContain("LIO");
    expect(explainDeck("sae")).toContain("SAE");
    expect(explainDeck("world")).toContain("when its rival plays its card");
  });
});

describe("the panels", () => {
  it("open one at a time from the score track, Escalation and Credibility, and a second tap closes", async () => {
    await render(screenAt(null, frameAt(3)));
    expect(panels()).toHaveLength(0);
    for (const name of ["Score track", "Escalation", "Credibility"]) {
      await tap(button(`What does ${name} mean?`));
      expect(names()).toEqual([name]);
    }
    await tap(button("What does Credibility mean?"));
    expect(panels()).toHaveLength(0);
  });

  it("closes on Escape with the keyboard back on the button", async () => {
    await render(screenAt(null, frameAt(3)));
    const from = button("What does Escalation mean?");
    from.focus();
    await tap(from);
    await acted(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })));
    expect(panels()).toHaveLength(0);
    expect(document.activeElement).toBe(from);
  });

  it('opens Escalation\'s from "closed" on the map, by mouse too, and Close goes back to the region', async () => {
    await render(screenAt(null, frameAt(3)));
    const tag = page.querySelector(".dm-label-closed")!;
    const region = tag.closest("button")!;
    region.focus();
    await tap(tag);
    expect(names()).toEqual(["Escalation"]);
    // The panel is drawn far from the tap, so the keyboard and a screen reader go to it.
    expect(document.activeElement?.textContent).toBe("Close");
    expect(panels()[0]!.textContent).toContain("closes at 3");
    await tap([...panels()[0]!.querySelectorAll("button")].find((b) => b.textContent === "Close")!);
    expect(document.activeElement).toBe(region);
  });

  it("leaves a tap anywhere else on the region's label to the map", async () => {
    await render(screenAt(null, frameAt(3)));
    await tap(page.querySelector(".dm-label-name")!);
    expect(panels()).toHaveLength(0);
  });

  it("has a button over a closed region's name in the zoomed-in header, and none over an open one's", async () => {
    await render(screenAt(null, frameAt(3)));
    const closed = page.querySelectorAll<HTMLElement>('.dm-head-region[data-closed="true"]');
    expect(closed).toHaveLength(1);
    expect(page.querySelectorAll(".dm-head-why")).toHaveLength(1);
    await tap(page.querySelector(".dm-head-why")!);
    expect(names()).toEqual(["Escalation"]);
  });

  it("offers no Credibility panel on a map without it", async () => {
    await render(screenAt(null, quiet()));
    expect(button("What does Credibility mean?")).toBeUndefined();
  });
});
