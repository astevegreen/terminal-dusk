// Game length, rival cards, hands left at each era's end and the draw pile (#922), from hand-made frames and
// summaries, then from a small real run at 3 plays a turn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatText } from "./report.mjs";
import { runBalance } from "./run.mjs";
import { firstThat } from "./search.mjs";
import { balanceStats } from "./stats.mjs";
import { rivalCards, turnNumbers, turnTracker } from "./turn-stats.mjs";

const frame = (turn, era, hands, events = [], status = { kind: "playing" }) => ({
  view: { public: { turn, era, handSize: 8, status }, counts: { hands } },
  events,
});
const drawn = (side) => ({ kind: "cardDrawnHidden", visibility: "public", side });

test("the hands at an era's end leave out the next era's refill, and the game's end counts the last era", () => {
  const tracker = turnTracker(frame(1, "era-1", { lio: 8, sae: 8 }));
  // A card effect's draw before the era starts stays in the hand; the refill after eraStarted does not.
  tracker.observe(
    frame(4, "era-2", { lio: 8, sae: 8 }, [
      drawn("lio"),
      { kind: "eraStarted", era: "era-2" },
      drawn("lio"),
      drawn("lio"),
      drawn("sae"),
    ]),
  );
  const end = tracker.finish(frame(5, "era-2", { lio: 3, sae: 4 }, [], { kind: "over" }));
  assert.equal(end.endTurn, 5);
  assert.deepEqual(end.handsAtEraEnd, [
    { era: "era-1", lio: 6, sae: 7 },
    { era: "era-2", lio: 3, sae: 4 },
  ]);
});

test("without a map (no era in the public view) the eras are named by the first era and the eraStarted events", () => {
  const noEra = (hands, events = []) => ({ ...frame(1, undefined, hands, events) });
  const tracker = turnTracker(noEra({ lio: 8, sae: 8 }));
  tracker.observe(noEra({ lio: 8, sae: 8 }, [{ kind: "eraStarted", era: "era-2" }, drawn("lio")]));
  const end = tracker.finish(noEra({ lio: 5, sae: 5 }));
  assert.deepEqual(
    end.handsAtEraEnd.map((e) => e.era),
    ["era-1", "era-2"],
  );
});

test("the draw pile: reshuffles are counted, and a hand that starts a turn below the hand size is short", () => {
  const tracker = turnTracker(frame(1, "era-1", { lio: 8, sae: 8 }));
  tracker.observe(frame(1, "era-1", { lio: 6, sae: 6 }, [{ kind: "drawPileReshuffled", cards: 4 }]));
  tracker.observe(frame(2, "era-1", { lio: 8, sae: 7 }, [{ kind: "drawPileReshuffled", cards: 2 }]));
  tracker.observe(frame(2, "era-1", { lio: 5, sae: 5 })); // the same turn again: not a new refill
  const end = tracker.finish(frame(2, "era-1", { lio: 4, sae: 4 }, [], { kind: "over" }));
  assert.deepEqual(end.drawPile, { reshuffles: 2, shortRefills: 1 });
});

const SIDE_OF = { l1: "lio", l2: "lio", s1: "sae", n1: "neutral" };
const affiliationOf = (card) => SIDE_OF[card];
const pick = (side, card) => ({ side, value: { kind: "chooseCard", card } });
const play = (side, card, as) => ({ side, value: { kind: "playCardAs", card, as } });

test("rival cards: a rival's card played for points or picked to open counts; own, neutral and events do not", () => {
  const log = [
    pick("lio", "s1"),
    play("lio", "s1", "points"),
    play("lio", "n1", "points"),
    play("lio", "l1", "points"),
    pick("sae", "l1"),
    play("sae", "l2", "points"),
    play("sae", "l1", "event"),
    { side: "sae", value: { kind: "yesNo", yes: true } },
    { side: "both" }, // an entry with no answer (a timeout) is skipped, not a crash
  ];
  assert.deepEqual(rivalCards(log, affiliationOf), { lio: { points: 1, picks: 1 }, sae: { points: 1, picks: 1 } });
});

const over = (reason) => ({ kind: "over", winner: "lio", reason });
const game = (reason, endTurn, log, handsAtEraEnd, drawPile = { reshuffles: 1, shortRefills: 0 }) => ({
  status: over(reason),
  answers: log.length,
  log,
  endTurn,
  handsAtEraEnd,
  drawPile,
});

test("the turns numbers: endings by reason and turn, rival cards and hands per game, the draw pile", () => {
  const games = [
    game("trackEnd", 5, [play("lio", "s1", "points")], [{ era: "era-1", lio: 5, sae: 5 }]),
    game(
      "turnLimitReached",
      10,
      [],
      [
        { era: "era-1", lio: 4, sae: 5 },
        { era: "era-2", lio: 5, sae: 5 },
      ],
      {
        reshuffles: 2,
        shortRefills: 3,
      },
    ),
    game("turnLimitReached", 10, [pick("sae", "l1")], [{ era: "era-1", lio: 6, sae: 5 }]),
  ];
  const turns = turnNumbers(games, affiliationOf);
  assert.deepEqual(turns.endings, [
    { reason: "trackEnd", games: 1, averageTurn: 5, turns: { 5: 1 } },
    { reason: "turnLimitReached", games: 2, averageTurn: 10, turns: { 10: 2 } },
  ]);
  assert.deepEqual(turns.rivalCards, { lio: { points: 0.33, picks: 0 }, sae: { points: 0, picks: 0.33 } });
  assert.deepEqual(turns.handsAtEraEnd, [
    { era: "era-1", games: 3, lio: 5, sae: 5 },
    { era: "era-2", games: 1, lio: 5, sae: 5 },
  ]);
  assert.deepEqual(turns.drawPile, { reshuffles: 1.33, shortRefills: 3, gamesShort: 1 });
});

test("hand-made summaries without an end turn add no turns numbers, so older reports stay as they were", () => {
  const stats = balanceStats([{ status: over("test"), answers: 0, log: [] }]);
  assert.equal(stats.turns, undefined);
  assert.doesNotMatch(formatText(stats), /Rival cards/);
});

test("a real six-region run at 3 plays a turn reports the turns section from its own games", () => {
  // The first seed whose two games both run to the last turn: a game the track ends in the middle of a turn leaves a
  // hand with a card more (#1106).
  const stats = firstThat(
    "seed turns-test-1 to -20 whose two games both run to the turn limit",
    20,
    (i) =>
      runBalance({
        scenario: "six-region",
        games: 2,
        seed: `turns-test-${i + 1}`,
        plays: 3,
        tiers: { lio: "medium", sae: "medium" },
      }),
    ({ turns }) => turns.endings.every((ending) => ending.reason === "turnLimitReached"),
  );
  const { turns } = stats;
  assert.equal(stats.setup.playsPerTurn, 3);
  assert.equal(turns.games, 2);
  assert.equal(
    turns.endings.reduce((n, e) => n + e.games, 0),
    2,
  );
  // Each turn takes an opening card and 3 plays from a hand of 8, so at most 4 are left at an era's end.
  for (const end of turns.handsAtEraEnd) assert.ok(end.lio <= 4 && end.sae <= 4, JSON.stringify(end));
  const text = formatText(stats);
  assert.match(text, /Game ends \(2 games/);
  assert.match(text, /Rival cards, per side/);
  assert.match(text, /Cards left in hand at each era's end/);
  assert.match(text, /Draw pile: [\d.]+ reshuffles/);
});
