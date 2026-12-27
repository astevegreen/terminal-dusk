// @vitest-environment happy-dom
// The scoring walk (#777): when a new frame brings an era's scoring, the scoring card shows each region in order with its
// levels, points and track move, Next region and Skip to the end move on, a total panel follows, and Continue or
// Escape close it. A newer frame during the walk does not cut it short. Sizes and the map's fit are in
// e2e/scoringWalk.e2e.ts.
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { map } from "./test/mapFixture.ts";
import { ERA, after, first, moved, scored, scoring, walkScreen } from "./test/scoringWalkKit.tsx";

const { page, show, card, total, button, click, key } = walkScreen();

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
    // The Worth line names every part of the points, the 1 for each battleground too (27 Dec 2026 playtest).
    expect(card()!.querySelector(".scoring-worth")!.textContent).toMatch(
      /^Worth: present \d+, ahead \d+, every battleground \d+; \+1 for each battleground held$/,
    );
    // West: LIO holds Alderland and leads; SAE holds nothing there.
    expect(card()!.querySelector('[data-side="lio"] .scoring-holds')!.textContent).toMatch(/^ahead, /);
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^controls no country, /);
    await click("Next region");
    // East: SAE holds Birchmark and leads; LIO holds nothing there.
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^ahead, /);
    expect(card()!.querySelector('[data-side="lio"] .scoring-holds')!.textContent).toMatch(/^controls no country, /);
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
    expect(card()!.querySelector('[data-side="sae"] .scoring-holds')!.textContent).toMatch(/^controls no country, /);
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
