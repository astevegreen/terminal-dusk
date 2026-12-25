// The recap of the rival's move (#892), built from the move's events alone.
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { moveSummary } from "./moveSummary.ts";
import { tech } from "./test/deckFixture.ts";

const NAMES: Record<string, string> = { pl: "Poland", ua: "Ukraine" };
const country = (id: string): string => NAMES[id] ?? id;
const CARDS: Record<string, string> = { s3: "Pipeline Deal", l2: "Open Markets" };
const names = { country, card: (id: string): string => CARDS[id] ?? id, era: String, region: String };
/** The recap read as one text. */
const said = (...asked: Parameters<typeof moveSummary>): string | null => moveSummary(...asked)?.join(" ") ?? null;
const card = (id: string, as: "event" | "points", side: "lio" | "sae" = "sae"): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side,
  card: id,
  as,
});
const spent = (amount: number): GameEvent => ({ kind: "pointsSpent", visibility: "public", side: "sae", amount });
const placed = (id: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side: "sae",
  country: id,
  cost: 1,
});

describe("the summary of the rival's move", () => {
  it("says who played, for how many points, and each country's change, adding repeats up", () => {
    const trail = [spent(3), placed("pl"), placed("ua"), placed("ua")];
    expect(said(trail, "lio", names)).toBe("SAE played for 3 points: Poland +1, Ukraine +2.");
  });

  it("tells what the rival's card did to either side's influence, in the log's words", () => {
    const changed = (side: "lio" | "sae", change: number): GameEvent => ({
      kind: "influenceChanged",
      visibility: "public",
      side,
      country: "pl",
      change,
      source: "s3",
      by: "sae",
    });
    expect(said([card("s3", "event"), changed("lio", -1), changed("sae", 2)], "lio", names)).toBe(
      "SAE played Pipeline Deal for its event. LIO lost 1 influence in Poland. SAE gained 2 influence in Poland.",
    );
  });

  it("says one point in the singular", () => {
    expect(said([spent(1), placed("pl")], "lio", names)).toBe("SAE played for 1 point: Poland +1.");
  });

  it("says whose loss it is when an intervention or a realignment takes the rival's influence", () => {
    const intervened: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "sae",
      country: "pl",
      stability: 1,
      points: 3,
      draw: 2,
      result: 3,
      removed: 1,
      added: 2,
    };
    expect(said([spent(3), intervened], "lio", names)).toBe(
      "SAE played for 3 points. Intervened in Poland, drew 2: LIO -1, SAE +2.",
    );
    const realigned: GameEvent = {
      kind: "realigned",
      visibility: "public",
      side: "sae",
      country: "ua",
      totals: { lio: 1, sae: 4 },
      loser: "lio",
      removed: 2,
    };
    expect(said([spent(1), realigned], "lio", names)).toBe(
      "SAE played for 1 point. Realigned Ukraine, 4 to 1: LIO -2.",
    );
  });

  it("names the card played and its points (#891)", () => {
    expect(said([card("s3", "points"), spent(3), placed("pl")], "lio", names)).toBe(
      "SAE played Pipeline Deal for 3 points: Poland +1.",
    );
    expect(said([card("s3", "points"), spent(1)], "lio", names)).toBe("SAE played Pipeline Deal for 1 point.");
  });

  it("names the card played for its event, and says so even when the event spends points (#891)", () => {
    expect(said([card("s3", "event"), placed("pl"), placed("ua")], "lio", names)).toBe(
      "SAE played Pipeline Deal for its event: Poland +1, Ukraine +1.",
    );
    expect(said([card("s3", "event"), spent(2)], "lio", names)).toBe("SAE played Pipeline Deal for its event.");
  });

  it("names a card played for points before its frame spends them, and each of two cards", () => {
    expect(said([card("s3", "points")], "lio", names)).toBe("SAE played Pipeline Deal for its points.");
    expect(said([card("s3", "points"), spent(2), card("l2", "event")], "lio", names)).toBe(
      "SAE played Pipeline Deal for 2 points. SAE played Open Markets for its event.",
    );
  });

  it("gives each card, each intervention and each draw a line, under the card that caused it", () => {
    const missed: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "sae",
      country: "pl",
      stability: 3,
      points: 3,
      draw: 1,
      result: -2,
      removed: 0,
      added: 0,
    };
    const drawn: GameEvent = { kind: "contingencyDrawn", visibility: "public", deck: "world", value: 4 };
    const trail = [card("s3", "points"), spent(3), missed, card("l2", "event"), drawn, spent(1), placed("ua")];
    expect(moveSummary(trail, "lio", names)).toEqual([
      "SAE played Pipeline Deal for 3 points.",
      "Intervened in Poland, drew 1: no change.",
      "SAE played Open Markets for its event: Ukraine +1.",
      "A contingency was drawn from the World deck: 4.",
    ]);
  });

  it("tells the draws behind an intervention, a realignment and a crisis once, with their result", () => {
    const draw = (deck: "lio" | "sae" | "world", value: number): GameEvent => ({
      kind: "contingencyDrawn",
      visibility: "public",
      deck,
      value,
    });
    const hit: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "sae",
      country: "pl",
      stability: 1,
      points: 3,
      draw: 2,
      result: 3,
      removed: 1,
      added: 2,
    };
    const reshuffled: GameEvent = { kind: "contingencyDeckReshuffled", visibility: "public", deck: "sae" };
    const crisis: GameEvent = { kind: "escalationCrisis", visibility: "public", side: "sae", value: 4 };
    expect(
      moveSummary(
        [card("s3", "points"), spent(3), draw("sae", 2), reshuffled, hit, draw("sae", 4), crisis],
        "lio",
        names,
      ),
    ).toEqual([
      "SAE played Pipeline Deal for 3 points.",
      "Intervened in Poland, drew 2: LIO -1, SAE +2.",
      "Crisis: SAE drew 4.",
    ]);
    const realigned: GameEvent = {
      kind: "realigned",
      visibility: "public",
      side: "sae",
      country: "ua",
      totals: { lio: 1, sae: 4 },
      loser: "lio",
      removed: 2,
    };
    // LIO's 1 is set aside and drawn again; the World draw before it is the card's own and keeps its line.
    const again: GameEvent = { kind: "abilityRedraw", visibility: "public", side: "lio", deck: "lio", setAside: 1 };
    const trail = [spent(1), draw("world", 6), draw("lio", 1), again, draw("lio", 1), draw("sae", 4), realigned];
    expect(moveSummary(trail, "lio", names)).toEqual([
      "SAE played for 1 point.",
      "A contingency was drawn from the World deck: 6.",
      "Realigned Ukraine, 4 to 1: LIO -2.",
    ]);
  });

  it("tells a tech race attempt's draw once, in the attempt's own line", () => {
    const drawn: GameEvent = { kind: "contingencyDrawn", visibility: "public", deck: "sae", value: 4 };
    const attempt = { ...tech(4, 0, -1, "sae"), card: "s3" } as GameEvent;
    const lines = moveSummary([drawn, attempt], "lio", names) ?? [];
    expect(lines.filter((line) => line.includes("contingency was drawn"))).toEqual([]);
    expect(lines.filter((line) => /\bdrew 4\b|\bdraws? 4\b/.test(line))).toHaveLength(1);
  });

  it("names the lead card, and a card whose reaction acted", () => {
    const lead = [spent(2), placed("pl")];
    expect(moveSummary(lead, "lio", names, false, new Map([[lead[0]!, { kind: "lead", card: "s3" }]]))).toEqual([
      "SAE's lead card, Pipeline Deal: Poland +1.",
    ]);
    const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "l2", hook: "cardPlayed" };
    expect(moveSummary([card("s3", "points"), spent(1), placed("pl"), fired, placed("ua")], "lio", names)).toEqual([
      "SAE played Pipeline Deal for 1 point: Poland +1.",
      "Open Markets' reaction: Ukraine +1.",
    ]);
  });

  it("names every reaction fired together, since nothing says which of them did what", () => {
    const fired = (source: string, hook: "turnEnd" | "cardPlayed" = "turnEnd"): GameEvent => ({
      kind: "triggerFired",
      visibility: "public",
      source,
      hook,
    });
    const move = [card("s3", "points"), spent(1), placed("pl")];
    expect(moveSummary([...move, fired("l2"), fired("s3"), placed("ua")], "lio", names)).toEqual([
      "SAE played Pipeline Deal for 1 point: Poland +1.",
      "Reactions (Open Markets, Pipeline Deal): Ukraine +1.",
    ]);
    // Fired at different moments, the first did nothing.
    expect(moveSummary([...move, fired("l2", "cardPlayed"), fired("s3"), placed("ua")], "lio", names)).toEqual([
      "SAE played Pipeline Deal for 1 point: Poland +1.",
      "Pipeline Deal's reaction: Ukraine +1.",
    ]);
  });

  it("leaves out a reaction that did nothing", () => {
    const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "l2", hook: "turnEnd" };
    expect(moveSummary([spent(1), placed("pl"), fired], "lio", names)).toEqual(["SAE played for 1 point: Poland +1."]);
  });

  it("is nothing when the viewer played the card, even when its event then acts for the rival (#891)", () => {
    expect(said([card("s3", "points", "lio"), placed("pl")], "lio", names)).toBeNull();
  });

  it("keeps to short forms without a card, points or countries", () => {
    expect(said([placed("pl")], "lio", names)).toBe("SAE's move: Poland +1.");
    expect(said([spent(2)], "lio", names)).toBe("SAE played for 2 points.");
    expect(said([{ kind: "playPassed", visibility: "public", side: "sae" }], "lio", names)).toBe("SAE passed.");
  });

  it("is nothing for a move that began with the viewer's own event, even when it ends on the rival's", () => {
    const own: GameEvent = { kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 };
    expect(said([own, placed("pl")], "lio", names)).toBeNull();
  });

  it("still says SAE's move, to LIO, when it ends by showing LIO's hand (that side is whose hand, not who acted)", () => {
    const shown: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 };
    expect(said([spent(2), placed("pl"), shown], "lio", names)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("still says SAE's move, to LIO, when the turn-end refill that ends it is LIO's draw", () => {
    const refill: GameEvent = { kind: "cardDrawnHidden", visibility: "public", side: "lio" };
    expect(said([spent(2), placed("pl"), refill], "lio", names)).toBe("SAE played for 2 points: Poland +1.");
  });

  it("adds up the points of a move that spends them twice", () => {
    expect(said([spent(2), placed("pl"), spent(1)], "lio", names)).toBe("SAE played for 3 points: Poland +1.");
  });

  it("is nothing for the viewer's own move, a spectator, a draw only, or no events", () => {
    expect(said([spent(2), placed("pl")], "sae", names)).toBeNull();
    expect(said([spent(2), placed("pl")], "spectator", names)).toBeNull();
    expect(said([{ kind: "cardDrawnHidden", visibility: "public", side: "sae" }], "lio", names)).toBeNull();
    expect(said([], "lio", names)).toBeNull();
  });
});
