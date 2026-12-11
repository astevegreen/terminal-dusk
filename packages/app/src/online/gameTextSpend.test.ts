// A spend is not a choice (Decision (architect) on the online-log stand-in follow-up): inside a late side's stand-in
// run, "LIO spent N points." is never marked "Played for LIO", because a card's event can give points the stand-in
// did not choose. The choice behind a spend is marked through its own events: the card played for its points
// (cardPlayed) and what the points went to (influencePlaced, intervened, realigned, techRaceAttempted).
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { logLines, standInLine } from "./gameText.ts";

const lineOf = (e: GameEvent): string => ("side" in e ? `${e.kind} ${String(e.side)}` : e.kind);
const mark = (line: string): string => standInLine("lio", line);
const pub = "public" as const;
const drawn = { kind: "cardDrawnHidden", visibility: pub, side: "lio" };
const spent = { kind: "pointsSpent", visibility: pub, side: "lio", amount: 3 };
const placed = { kind: "influencePlaced", visibility: pub, side: "lio", country: "c1", cost: 1 };
const played = { kind: "cardPlayed", visibility: pub, side: "lio", card: "l1", as: "points" };
const scored = { kind: "regionScored", visibility: pub };
const run = (events: readonly unknown[]) => [{ side: "lio" as const, start: 0, count: events.length }];
const lines = (events: readonly unknown[], runs = run(events)) => logLines(events as GameEvent[], runs, lineOf);

describe("logLines: a spend inside a stand-in run is not marked as the stand-in's choice", () => {
  it("a run whose only LIO event is a spend a card's event gave leaves it unmarked, then says the default answer", () => {
    expect(lines([drawn, spent, scored])).toEqual([
      "cardDrawnHidden lio",
      "pointsSpent lio",
      "regionScored",
      mark("the default answer"),
    ]);
  });

  it("marks what the points went to, not the spend", () => {
    expect(lines([spent, placed])).toEqual(["pointsSpent lio", mark("influencePlaced lio")]);
  });

  it("marks the card played for its points, not the spend it starts", () => {
    expect(lines([played, spent])).toEqual([mark("cardPlayed lio"), "pointsSpent lio"]);
  });

  it("marks nothing outside a stand-in run", () => {
    expect(lines([played, spent, placed], [])).toEqual(["cardPlayed lio", "pointsSpent lio", "influencePlaced lio"]);
  });
});
