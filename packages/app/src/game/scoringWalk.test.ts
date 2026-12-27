// How an era's scoring events are sorted for the scoring card and the total panel (#777), and how a region's standing
// reads from the frame: levels, countries, battlegrounds and closed.
import type { GameEvent, GameMap, PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { LEVEL_WORDS, beforeEvent, cappedAt, cappedText, regionFacts, scoringBatch } from "./scoringWalk.ts";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";

const scored = (region: string, lio: number, sae: number): GameEvent => ({
  kind: "regionScored",
  visibility: "public",
  region,
  lio,
  sae,
});
const moved = (from: number, to: number): GameEvent => ({ kind: "scoreChanged", visibility: "public", from, to });

describe("scoringBatch", () => {
  it("gives null when no region scored", () => {
    expect(scoringBatch([moved(0, 1)])).toBeNull();
    expect(scoringBatch([])).toBeNull();
  });

  it("keeps the regions in the events' order, each with the move that followed it", () => {
    const batch = scoringBatch([scored("west", 5, 2), moved(0, -3), scored("east", 1, 4), moved(-3, 0)]);
    expect(batch?.regions).toEqual([
      { region: "west", lio: 5, sae: 2, move: { from: 0, to: -3 } },
      { region: "east", lio: 1, sae: 4, move: { from: -3, to: 0 } },
    ]);
    expect(batch?.track).toEqual({ from: 0, to: 0 });
  });

  it("gives an equal region no move, and a move after it belongs to the tech race, not to the region", () => {
    const batch = scoringBatch([scored("west", 3, 3), moved(0, 1)]);
    expect(batch?.regions[0]?.move).toBeNull();
    expect(batch?.track).toEqual({ from: 0, to: 1 });
  });

  it("starts the track's move at the scoring, not at a Credibility gap just before it (playtest round 4)", () => {
    const batch = scoringBatch([moved(0, 1), scored("west", 5, 2), moved(1, -2)]);
    expect(batch?.track).toEqual({ from: 1, to: -2 });
    expect(batch?.regions[0]?.move).toEqual({ from: 1, to: -2 });
    expect(scoringBatch([moved(0, 1), scored("west", 2, 2)])?.track).toBeNull();
  });

  it("leaves out a card's own move of the score, the next turn's in the same frame (#1106)", () => {
    const card: GameEvent = { ...(moved(-3, -2) as object), source: "s1", by: "sae" } as GameEvent;
    const batch = scoringBatch([scored("west", 5, 2), moved(0, -3), card]);
    expect(batch?.track).toEqual({ from: 0, to: -3 });
    expect(scoringBatch([scored("west", 2, 2), card])?.track).toBeNull();
  });

  it("has no track move when the track never moved", () => {
    expect(scoringBatch([scored("west", 2, 2)])?.track).toBeNull();
  });
});

describe("regionFacts", () => {
  const scoring = { track: { end: 20, start: 0 }, regions: [{ region: "west", present: 2, ahead: 3, all: 5 }] };
  const pubOf = (more: Partial<PublicState>, mapMore: Partial<GameMap> = {}): PublicState => {
    const pub = withMap(baseFrame()).view.public;
    return { ...pub, map: { ...map, scoring, ...mapMore }, ...more };
  };

  it("names the region and counts each side's countries and battlegrounds", () => {
    const facts = regionFacts(pubOf({}, { battlegrounds: [{ era: "era-1", countries: ["w1", "w2"] }] }), "west");
    expect(facts.name).toBe("Western Shore");
    expect(facts.countries).toBe(3);
    expect(facts.battlegrounds).toBe(2);
    expect(facts.worth).toEqual({ present: 2, ahead: 3, all: 5 });
    // Only Alderland (w1: 3 against 0, stability 2) is LIO's; Cedaria (2 against 1, stability 3) is not controlled.
    expect(facts.sides.lio).toMatchObject({ countries: 1, battlegrounds: 1 });
    expect(facts.sides.sae.countries).toBe(0);
    expect(facts.closed).toBe(false);
  });

  // West: Alderland (w1) is LIO's, Cedaria (w2) and Elmhaven (w3) are held by nobody; SAE holds nothing there.
  it("gives each side its own level: ahead with no battlegrounds, none for a side that holds nothing", () => {
    const facts = regionFacts(pubOf({}), "west");
    expect(facts.sides.lio.level).toBe("ahead");
    expect(facts.sides.sae.level).toBe("none");
  });

  it("gives present to a side that holds a country but trails on battlegrounds", () => {
    // Cedaria (w2) is the battleground and nobody controls it, so LIO holds a country without leading on grounds.
    const facts = regionFacts(pubOf({}, { battlegrounds: [{ era: "era-1", countries: ["w2"] }] }), "west");
    expect(facts.sides.lio.level).toBe("present");
    expect(facts.sides.sae.level).toBe("none");
  });

  it("gives all to a side that holds every battleground", () => {
    const facts = regionFacts(pubOf({}, { battlegrounds: [{ era: "era-1", countries: ["w1"] }] }), "west");
    expect(facts.sides.lio.level).toBe("all");
    expect(facts.sides.sae.level).toBe("none");
  });

  it("gives the levels of the era the public part names", () => {
    const lists = [
      { era: "era-1", countries: ["w1"] },
      { era: "era-2", countries: [] },
    ];
    expect(regionFacts(pubOf({ era: "era-1" }, { battlegrounds: lists }), "west").sides.lio.level).toBe("all");
    expect(regionFacts(pubOf({ era: "era-2" }, { battlegrounds: lists }), "west").sides.lio.level).toBe("ahead");
  });

  it("says each level in words", () => {
    expect(LEVEL_WORDS).toEqual({
      none: "controls no country",
      present: "present",
      ahead: "ahead",
      all: "holds every battleground",
    });
  });

  it("marks a region Escalation has closed", () => {
    const facts = regionFacts(pubOf({ escalation: 3 }, { closingOrder: ["west"] }), "west");
    expect(facts.closed).toBe(true);
  });
});

describe("scoringBatch with the era's cap (#1096)", () => {
  // Cap 10. West: SAE 11, the track moves 0 to 10 (worth 11). East: LIO 1, worth 10, still held at 10, so no move of
  // its own. Quantum Computing for LIO: worth 9, the track moves 10 to 9. That move is the tech race's, not east's.
  const events = [scored("west", 0, 11), moved(0, 10), scored("east", 1, 0), moved(10, 9)];

  it("does not give Quantum Computing's move to the last region when the cap swallowed that region's own", () => {
    const batch = scoringBatch(events, 10)!;
    expect(batch.regions.map((r) => r.move)).toEqual([{ from: 0, to: 10 }, null]);
    expect(batch.track).toEqual({ from: 0, to: 9 });
  });

  it("still gives a region the move that follows it when the cap lets it move", () => {
    const batch = scoringBatch([scored("west", 0, 8), moved(0, 8), scored("east", 0, 5), moved(8, 10)], 10)!;
    expect(batch.regions.map((r) => r.move)).toEqual([
      { from: 0, to: 8 },
      { from: 8, to: 10 },
    ]);
  });

  it("without a cap, a region whose sides differ takes the move after it, as before", () => {
    expect(scoringBatch(events)!.regions.map((r) => r.move)).toEqual([
      { from: 0, to: 10 },
      { from: 10, to: 9 },
    ]);
  });
});

describe("cappedAt (#1156)", () => {
  const capped = (cap: number | undefined): PublicState => {
    const pub = withMap(baseFrame()).view.public;
    return {
      ...pub,
      map: { ...pub.map!, scoring: { track: pub.map?.scoring?.track ?? 10, regions: [], maxMove: cap } },
    } as PublicState;
  };
  const batch = scoringBatch([scored("west", 0, 8), moved(0, 8), scored("east", 0, 5), moved(8, 10)])!;

  it("is the cap once the regions' running worth passes it, and not before", () => {
    expect(cappedAt(batch, capped(10), 0)).toBeNull();
    expect(cappedAt(batch, capped(10), 1)).toBe(10);
    expect(cappedAt(batch, capped(10))).toBe(10);
  });

  it("is null when the worth stays within the cap or the map has none", () => {
    expect(cappedAt(batch, capped(13))).toBeNull();
    expect(cappedAt(batch, capped(undefined))).toBeNull();
  });

  it("counts a move towards LIO as well", () => {
    const lio = scoringBatch([scored("west", 12, 0), moved(0, -10)])!;
    expect(cappedAt(lio, capped(10))).toBe(10);
  });

  it("follows the running net as the engine does: a later region for the other side can bring it back inside", () => {
    // SAE +12 puts the track at +10 (capped); LIO +5 then pulls it back to +7, so the scoring did not end capped.
    const back = scoringBatch([scored("west", 0, 12), moved(0, 10), scored("east", 5, 0), moved(10, 7)])!;
    expect(cappedAt(back, capped(10), 0)).toBe(10);
    expect(cappedAt(back, capped(10), 1)).toBeNull();
    expect(cappedAt(back, capped(10))).toBeNull();
  });

  it("holds the cap for a total that ends past it, even after a pull back", () => {
    const stays = scoringBatch([scored("west", 0, 12), moved(0, 10), scored("east", 1, 0)])!;
    expect(cappedAt(stays, capped(10))).toBe(10);
  });

  it("counts a Quantum Computing push that alone crosses the cap, and only in the whole scoring", () => {
    const pub = (marker: number): PublicState => {
      const base = capped(10);
      return {
        ...base,
        map: { ...base.map!, techRace: { steps: [{}, {}, {}], success: 4 } },
        techRace: { marker },
      } as unknown as PublicState;
    };
    const atCap = scoringBatch([scored("west", 0, 10), moved(0, 10)])!;
    expect(cappedAt(atCap, pub(3))).toBe(10);
    expect(cappedAt(atCap, pub(3), 0)).toBeNull();
    expect(cappedAt(atCap, pub(2))).toBeNull();
    expect(cappedAt(atCap, pub(-3))).toBeNull();
  });

  it("says the cap in a line", () => {
    expect(cappedText(10)).toBe("Capped: the score track moves at most 10 steps in one era's scoring.");
  });
});

describe("the board the walk shows when an era's event came in the scoring's frame (#1106)", () => {
  const pub = { ...withMap(baseFrame()).view.public, escalation: 0, score: 3 };
  const events: GameEvent[] = [
    { kind: "influenceChanged", visibility: "public", side: "sae", country: "w1", change: 2, source: "before" },
    { kind: "eraEventStarted", visibility: "public", era: "era-2", event: "x1" },
    { kind: "escalationChanged", visibility: "public", from: 1, to: 0 },
    { kind: "influenceChanged", visibility: "public", side: "lio", country: "w1", change: 1, source: "x1" },
    { kind: "influenceChanged", visibility: "public", side: "sae", country: "w3", change: -1, source: "x1" },
    { kind: "scoreChanged", visibility: "public", from: 1, to: 3, source: "x1" },
  ];
  const held = (entries: PublicState, id: string) => entries.influence!.find((e) => e.country === id);

  it("is the board before the event: its influence, Escalation and score", () => {
    const before = beforeEvent(pub, events);
    expect(held(before, "w1")).toEqual({ country: "w1", lio: 2, sae: 0 });
    expect(held(before, "w3")).toEqual({ country: "w3", lio: 1, sae: 2 });
    expect(before.escalation).toBe(1);
    expect(before.score).toBe(1);
  });

  it("is the frame's own board when no event started", () => {
    expect(beforeEvent(pub, events.slice(0, 1))).toBe(pub);
  });
});
