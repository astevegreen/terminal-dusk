// Whose move and which card a fixed change of influence, or a card's move of the score, belongs to in the recap (#1106;
// Decision (architect)): its event names both, since a lead card and a reaction have no play of their own to name them.
import type { CardId, Decision, GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { recapLines } from "./moveNotes.ts";
import { receive, start } from "./moveQueue.ts";

const first = withMap(baseFrame());
const by = (card: CardId): Side => (card.startsWith("l") ? "lio" : "sae");
/** `card` changes `side`'s influence in `country`. */
const changed = (card: CardId, side: Side, country: string, change: number): GameEvent => ({
  kind: "influenceChanged",
  visibility: "public",
  side,
  country,
  change,
  source: card,
  by: by(card),
});
/** `card` moves the score from `from` to `to`; the score moves for another reason with no card. */
const scored = (from: number, to: number, card?: CardId): GameEvent => ({
  kind: "scoreChanged",
  visibility: "public",
  from,
  to,
  ...(card === undefined ? {} : { source: card, by: by(card) }),
});
const spent = (side: Side, amount: number): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount });
const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const revealed = (one: CardId, two: CardId): GameEvent => ({
  kind: "openingRevealed",
  visibility: "public",
  picks: [
    { card: one, by: by(one) },
    { card: two, by: by(two) },
  ],
});
const played = (card: CardId): GameEvent => ({
  kind: "cardPlayed",
  visibility: "public",
  side: by(card),
  card,
  as: "event",
});
const yourPlay: Decision = { id: "play", side: "lio", kind: "playCardAs", options: {} };

/** What is in play at the end of a frame: the leads left, or the card played, after `plays` plays; `running`: the first
 *  has given its points and waits on its placements. */
type InPlay = { cards?: CardId[]; running?: boolean; plays?: number; decision?: Decision | null };
const waitsAt = (card: CardId): Frame["view"]["public"]["stack"] => [
  { kind: "program", source: card, next: 0, vars: [], steps: [{ op: "spendPoints", side: by(card), amount: 1 }] },
];
/** LIO's recap once the frames of `steps` have come, the first after a frame with `before` in play. */
function recap(before: InPlay, ...steps: (InPlay & { events: GameEvent[] })[]): string[] | null {
  const frame = (
    { cards = [], running = false, plays = 0, decision = null }: InPlay,
    seq: number,
    events: GameEvent[],
  ): Frame => ({
    ...first,
    seq: first.seq + seq,
    events,
    decision,
    view: {
      ...first.view,
      public: {
        ...first.view.public,
        stack: [],
        inPlay: cards,
        inPlayBy: cards.map(by),
        playsMade: plays,
        ...(running ? { stack: waitsAt(cards[0]!) } : {}),
      },
    },
  });
  const opened = start(frame(before, 0, []));
  const options = { pace: "live", walks: false, instant: true } as const;
  const state = steps.reduce((s, step, at) => receive(s, frame(step, at + 1, step.events), options), opened);
  return recapLines(state, (id) => id.toUpperCase());
}

describe("the recap of a fixed change of influence", () => {
  const mine = changed("l1", "sae", "e1", -1);
  const theirs = changed("s1", "sae", "w2", 2);
  const THEIRS = ["SAE's lead card, S1.", "SAE gained 2 influence in Cedaria."];

  it("tells the rival's lead card that only changes influence", () => {
    expect(recap({ cards: ["s1"] }, { events: [theirs], decision: yourPlay })).toEqual(THEIRS);
  });

  it("tells the rival's lead alone when both leads only change influence in one frame, in either order", () => {
    expect(recap({}, { events: [revealed("s1", "l1"), theirs, mine], decision: yourPlay })).toEqual(THEIRS);
    expect(recap({}, { events: [revealed("l1", "s1"), mine, theirs], decision: yourPlay })).toEqual(THEIRS);
  });

  it("tells the rival's lead and then its play, when both come in one frame with the viewer's lead", () => {
    const play = [played("s2"), changed("s2", "lio", "w1", -1)];
    const PLAY = ["SAE played S2 for its event.", "LIO lost 1 influence in Alderland."];
    for (const leads of [
      [revealed("s1", "l1"), theirs, mine],
      [revealed("l1", "s1"), mine, theirs],
    ])
      expect(recap({}, { events: [...leads, ...play], plays: 2, decision: yourPlay })).toEqual([...THEIRS, ...PLAY]);
  });

  it("tells the rival's lead and then its play after the viewer's last action, all in one frame", () => {
    const events = [placed("lio", "w1"), theirs, played("s2"), changed("s2", "lio", "w1", -1)];
    expect(recap({ cards: ["l1", "s1"], running: true }, { events, plays: 2, decision: yourPlay })).toEqual([
      ...THEIRS,
      "SAE played S2 for its event.",
      "LIO lost 1 influence in Alderland.",
    ]);
  });

  it("tells a change by a lead card's later reaction as its reaction, not its lead, in the frame that revealed it", () => {
    const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "s1", hook: "cardPlayed" };
    const events = [revealed("s1", "l1"), played("l2"), fired, theirs];
    expect(recap({}, { events, plays: 1 })).toEqual(["S1's reaction.", "SAE gained 2 influence in Cedaria."]);
  });

  it("gives a change before the second lead's points to that lead, not to the one before it", () => {
    const events = [placed("lio", "w1"), theirs, spent("sae", 1), placed("sae", "e2")];
    const lines = recap({ cards: ["l1", "s1"], running: true }, { events, cards: ["s1"], running: true });
    expect(lines).toEqual(["SAE's lead card, S1: Dunmoor +1.", THEIRS[1]]);
  });

  it("tells the rival's lead that only changes influence, in the frame that ends the viewer's own lead", () => {
    const events = [placed("lio", "w1"), theirs];
    expect(recap({ cards: ["l1", "s1"], running: true }, { events, decision: yourPlay })).toEqual(THEIRS);
  });

  it("gives a draw beside the second lead's change to that lead too", () => {
    const drawn: GameEvent = { kind: "contingencyDrawn", visibility: "public", deck: "sae", value: 4 };
    const events = [placed("lio", "w1"), theirs, drawn];
    const lines = recap({ cards: ["l1", "s1"], running: true }, { events, decision: yourPlay });
    expect(lines).toEqual([...THEIRS, "A contingency was drawn from the SAE Contingency deck: 4."]);
  });

  it("gives a change after the second lead's points to that lead", () => {
    const events = [mine, spent("sae", 1), placed("sae", "e2"), theirs];
    const lines = recap({ cards: ["l1", "s1"] }, { events, decision: yourPlay });
    expect(lines?.slice(-2)).toEqual(THEIRS);
  });

  it("names a card the rival played once, though it has finished within the frame", () => {
    const events = [played("s2"), changed("s2", "sae", "e2", 1)];
    expect(recap({ plays: 1 }, { events, plays: 2, decision: yourPlay })).toEqual([
      "SAE played S2 for its event.",
      "SAE gained 1 influence in Dunmoor.",
    ]);
  });

  it("keeps the rival's whole move when a reaction of the viewer's own card ends it", () => {
    const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "l1", hook: "cardPlayed" };
    const lines = recap(
      { plays: 1 },
      { events: [played("s2"), spent("sae", 2), placed("sae", "e1")], cards: ["s2"], plays: 2 },
      { events: [placed("sae", "e2"), fired, mine], plays: 2 },
    );
    expect(lines).toEqual(["SAE played S2 for its event: Birchmark +1, Dunmoor +1."]);
  });

  it("tells a reaction of the rival's card by its name", () => {
    const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "s1", hook: "cardPlayed" };
    const events = [played("s2"), fired, theirs];
    expect(recap({ plays: 1 }, { events, plays: 2, decision: yourPlay })).toEqual([
      "SAE played S2 for its event.",
      "S1's reaction.",
      "SAE gained 2 influence in Cedaria.",
    ]);
  });
});

describe("the recap of a card's move of the score", () => {
  const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "s1", hook: "cardPlayed" };
  const TO_SAE = "The score track moves from even to SAE 1.";

  it("tells it under the rival's lead card, whichever lead comes first, and none of the viewer's own", () => {
    const [mine, theirs] = [scored(0, -1, "l1"), scored(0, 1, "s1")];
    const told = ["SAE's lead card, S1.", TO_SAE];
    expect(recap({ cards: ["s1"] }, { events: [theirs], decision: yourPlay })).toEqual(told);
    expect(recap({}, { events: [revealed("s1", "l1"), theirs, mine], decision: yourPlay })).toEqual(told);
    expect(recap({}, { events: [revealed("l1", "s1"), mine, theirs], decision: yourPlay })).toEqual(told);
    expect(recap({ cards: ["l1"] }, { events: [mine], decision: yourPlay })).toBeNull();
  });

  it("tells it with the card the rival played, and with a reaction by its name", () => {
    const events = [played("s2"), scored(0, 1, "s2"), fired, scored(1, 2, "s1")];
    expect(recap({ plays: 1 }, { events, plays: 2, decision: yourPlay })).toEqual([
      "SAE played S2 for its event.",
      TO_SAE,
      "S1's reaction.",
      "The score track moves from SAE 1 to SAE 2.",
    ]);
  });

  it("leaves a move no card made, a scoring's or a crisis's, to the log", () => {
    const events = [played("s2"), spent("sae", 1), placed("sae", "e2"), scored(0, 1)];
    expect(recap({ plays: 1 }, { events, plays: 2, decision: yourPlay })).toEqual([
      "SAE played S2 for its event: Dunmoor +1.",
    ]);
  });
});
