// Nothing the player should see of a move is lost (playtest round 3: "I got Syria and they wiped it before I could even
// see it"). Against the fast AI, the player's own last action, the rival's whole answer and the turn's end arrive
// together, and the summary of the rival's move stays until the player acts, whatever ends the rival's move.
import type { Decision, GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { baseFrame, withMap } from "../test/mapFixture.ts";
import { moveEvents, ownPlayAfter } from "./moveActor.ts";
import { advance, playing, receive, replayMove, start } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";

const LIVE: MoveOptions = { pace: "live", walks: true, instant: false };
const placed = (side: Side, country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});
const spent = (side: Side, amount: number): GameEvent => ({ kind: "pointsSpent", visibility: "public", side, amount });
const played = (side: Side): GameEvent => ({ kind: "cardPlayed", visibility: "public", side, card: "s3", as: "event" });
const asks = (id: string, kind: "yesNo" | "chooseCard" = "yesNo"): Decision =>
  ({ id, side: "lio", kind, options: {} }) as Decision;

const first = withMap(baseFrame());
const at = (seq: number, events: GameEvent[], decision: Decision | null = null): Frame => ({
  ...first,
  seq: first.seq + seq,
  events,
  decision,
});
const fed = (frames: Frame[], from: Frame = first): MoveState =>
  frames.reduce((state, frame) => receive(state, frame, LIVE), start(from));

/** Plays every beat, as the timers would; the events that had one, in order. */
function watched(state: MoveState): { seen: GameEvent[]; end: MoveState } {
  const seen: GameEvent[] = [];
  let next = state;
  while (playing(next)) {
    seen.push(next.queue[0]!.beats[next.at]!.event);
    next = advance(next, LIVE);
  }
  return { seen, end: next };
}
const names = { country: String, card: String, era: String, region: String };
const summaryOf = (state: MoveState): string | null =>
  moveSummary(state.trail, state.shown.viewer, names, state.ownPlay)?.join(" ") ?? null;
const revealed: GameEvent = {
  kind: "openingRevealed",
  visibility: "public",
  picks: [
    { card: "s1", by: "sae" },
    { card: "l1", by: "lio" },
  ],
};

describe("a player's own game", () => {
  it("plays their own result and the rival's whole answer, however many events wait", () => {
    const own = placed("lio", "w1");
    const answer = Array.from({ length: 16 }, (_, i) => placed("sae", i % 2 === 0 ? "e1" : "e2"));
    const state = fed([at(1, [own]), at(2, answer.slice(0, 8)), at(3, answer.slice(8), asks("d"))]);
    expect(watched(state).seen).toEqual([own, ...answer]);
  });

  it("still shows a spectator whose tab slept only the newest of a long wait", () => {
    const watcher = { ...first, viewer: "spectator" as const };
    const many = (seq: number): Frame => ({
      ...at(
        seq,
        Array.from({ length: 5 }, () => placed("sae", "e1")),
      ),
      viewer: "spectator",
    });
    expect(watched(fed([many(1), many(2), many(3)], watcher)).seen).toHaveLength(10);
  });
});

describe("the summary of the rival's move", () => {
  const move = [
    at(1, [spent("sae", 2), placed("sae", "e1")]),
    at(2, [placed("sae", "e2")], asks("lead", "chooseCard")),
  ];

  it("stays when the rival picks its lead card in secret, before the player has acted", () => {
    const { end } = watched(fed([...move, at(3, [], asks("lead", "chooseCard"))]));
    expect(summaryOf(end)).toBe("SAE played for 2 points: e1 +1, e2 +1.");
  });

  it("goes once the player acts, even when nothing public happened yet", () => {
    const { end } = watched(fed([...move, at(3, [], asks("next"))]));
    expect(summaryOf(end)).toBeNull();
  });

  it("shows when the rival's move ends by giving the player points to spend", () => {
    const { end } = watched(
      fed([
        at(1, [revealed, spent("sae", 2), placed("sae", "e1")]),
        at(2, [placed("sae", "e2"), spent("lio", 1)], asks("d")),
      ]),
    );
    expect(summaryOf(end)).toBe("SAE played for 2 points: e1 +1, e2 +1.");
  });

  it("shows when the rival's card alone came first, and the points it gives the player in the next frame", () => {
    const { end } = watched(fed([at(1, [played("sae")]), at(2, [spent("lio", 1)], asks("d"))]));
    expect(summaryOf(end)).toBe("SAE played s3 for its event.");
  });

  it("shows when the player's own last action came in the same frames as the rival's card", () => {
    const { end } = watched(fed([at(1, [placed("lio", "w1"), played("sae"), placed("sae", "e1")], asks("d"))]));
    expect(summaryOf(end)).toBe("SAE played s3 for its event: e1 +1.");
  });

  it("is still nothing for the player's own move, the one before the rival's reply", () => {
    expect(summaryOf(watched(fed([at(1, [placed("lio", "w1")], asks("d"))])).end)).toBeNull();
  });

  // The player plays SAE's card and takes its event first: SAE's spending is part of the player's own play (#891).
  const ownCard = at(1, [played("lio")], asks("order"));

  it("is nothing while the player spends their own card's points after the rival's event on it", () => {
    const event = [at(2, [spent("sae", 2)]), at(3, []), at(4, [placed("sae", "e1")])];
    const points = at(5, [placed("sae", "e2"), spent("lio", 3)], asks("spend"));
    const { end } = watched(fed([ownCard, ...event, points]));
    expect(summaryOf(end)).toBeNull();
    expect(summaryOf(watched(replayMove(end, LIVE)).end)).toBeNull();
  });

  it("is nothing then either when it all comes in one frame", () => {
    const all = at(2, [spent("sae", 2), placed("sae", "e1"), spent("lio", 3)], asks("spend"));
    expect(summaryOf(watched(fed([ownCard, all])).end)).toBeNull();
  });

  it("shows again for the rival's next card, which gives the player points", () => {
    const next = at(3, [played("sae"), placed("sae", "e1"), spent("lio", 1)], asks("d"));
    const { end } = watched(fed([ownCard, at(2, [spent("lio", 3)], asks("spend")), next]));
    expect(summaryOf(end)).toBe("SAE played s3 for its event: e1 +1.");
  });

  // The lead cards: no event says where the first ends and the second starts, but the frame says who picked the one that
  // resolves (`inPlayBy`, with its program on the stack).
  const lead = (frame: Frame, by: Side, resolving = true): Frame => ({
    ...frame,
    view: {
      ...frame.view,
      public: {
        ...frame.view.public,
        playsMade: 0,
        inPlayBy: [by],
        stack: resolving ? ([{}] as unknown as Frame["view"]["public"]["stack"]) : [],
      },
    },
  });
  const revealedFirst = (by: Side): GameEvent => ({
    ...revealed,
    picks: [
      { card: "l1", by },
      { card: "s1", by: by === "lio" ? "sae" : "lio" },
    ],
  });

  it("shows when the rival's lead card runs straight on from the player's own last action", () => {
    const mine = lead(at(1, [revealedFirst("lio"), spent("lio", 2)], asks("place")), "lio");
    const both = lead(at(2, [placed("lio", "w1"), spent("sae", 2)]), "sae");
    const { end } = watched(fed([mine, both, lead(at(3, [placed("sae", "e1")], asks("lead", "chooseCard")), "sae")]));
    expect(summaryOf(end)).toBe("SAE played for 2 points: e1 +1.");
    expect(summaryOf(watched(replayMove(end, LIVE)).end)).toBe("SAE played for 2 points: e1 +1.");
  });

  it("shows when the rival played the player's card, whose event the player took first", () => {
    const event = at(2, [spent("lio", 1)], asks("place"));
    const rest = at(3, [placed("lio", "w1"), spent("sae", 3), placed("sae", "e1")], asks("d"));
    const { end } = watched(fed([at(1, [played("sae")]), event, rest]));
    expect(summaryOf(end)).toBe("SAE played for 3 points: e1 +1.");
  });

  it("is nothing while the player spends the points of their own lead card, a rival's card that acted first", () => {
    const event = lead(at(1, [revealedFirst("lio"), spent("sae", 2)]), "lio");
    const { end } = watched(fed([event, lead(at(2, [placed("sae", "e1"), spent("lio", 1)], asks("d")), "lio")]));
    expect(summaryOf(end)).toBeNull();
  });

  it("stays when the rival's lead card ends in the frame the player's own starts in", () => {
    const theirs = lead(at(1, [revealedFirst("sae"), spent("sae", 1)]), "sae");
    const { end } = watched(fed([theirs, lead(at(2, [placed("sae", "e1"), spent("lio", 1)], asks("d")), "lio")]));
    expect(summaryOf(end)).toBe("SAE played for 1 point: e1 +1.");
  });

  it("does not take a card picked face up, before any card resolves, for a play", () => {
    expect(ownPlayAfter(true, lead(at(1, []), "sae", false))).toBe(true);
    expect(ownPlayAfter(true, lead(at(1, []), "sae"))).toBe(false);
  });

  it("keeps a spectator's trail whole", () => {
    const frame: Frame = { ...at(1, [placed("lio", "w1"), spent("sae", 2)]), viewer: "spectator" };
    expect(moveEvents(frame, false)).toEqual(frame.events);
  });

  it("counts only the rival's points and countries when the player's card also acted", () => {
    const trail = [spent("sae", 2), placed("sae", "e1"), spent("lio", 3)];
    expect(moveSummary(trail, "lio", names)).toEqual(["SAE played for 2 points: e1 +1."]);
  });
});
