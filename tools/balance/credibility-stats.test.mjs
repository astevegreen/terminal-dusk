// Credibility gaps in the balance report (#1105, audit B34): how far the gaps move the track, and the turn each came
// in (no intervention target all turn, a crisis in the turn, the turn's highest Escalation). Hand-made frames first,
// then real games on the shipped map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceConfig, scenarioConfig } from "./config.mjs";
import {
  credibilityLines,
  credibilityMoves,
  credibilityNumbers,
  credibilityTracker,
  hasInterveneTarget,
} from "./credibility-stats.mjs";
import { playBalanceGame } from "./play.mjs";
import { formatText } from "./report.mjs";
import { runBalance } from "./run.mjs";
import { firstThat } from "./search.mjs";

const gapOf = (side, required = 2, spent = 0) => ({ kind: "credibilityGap", side, spent, required });
const TABLE = {
  bands: [
    { from: 0, required: 2 },
    { from: 5, required: 0 },
  ],
  gap: 1,
};

/** A small public view: two regions, the first closing at Escalation 3, and the influence given. */
function view({ turn = 1, escalation = 0, influence = [], credibility = TABLE } = {}) {
  const countries = [
    { id: "a", region: "east" },
    { id: "b", region: "west" },
  ];
  return { turn, escalation, influence, map: { countries, closingOrder: ["east", "west"], credibility } };
}
const frame = (pub, events = []) => ({ view: { public: pub }, events });

test("each gap moves the track its table's amount towards the rival of the side that had it", () => {
  assert.equal(credibilityMoves([gapOf("lio"), gapOf("lio"), gapOf("sae")], 1), 1);
  assert.equal(credibilityMoves([gapOf("sae"), { kind: "escalationCrisis", side: "sae", value: 4 }], 2), -2);
  assert.equal(credibilityMoves([], 1), 0);
});

test("a side has an intervention target only where the rival has influence in an open region", () => {
  const rivalInEast = [{ country: "a", lio: 0, sae: 2 }];
  assert.equal(hasInterveneTarget(view({ influence: rivalInEast }), "lio"), true);
  assert.equal(hasInterveneTarget(view({ escalation: 3, influence: rivalInEast }), "lio"), false, "east is closed");
  assert.equal(hasInterveneTarget(view({ influence: rivalInEast }), "sae"), false, "LIO has nothing on the map");
});

test("each gap is told with its turn: no target all turn, a crisis in it, and the highest Escalation it reached", () => {
  const closed = [{ country: "a", lio: 0, sae: 2 }];
  const tracker = credibilityTracker(view({ escalation: 3 }));
  // Turn 1: LIO answers twice with SAE only in the closed region; SAE can reach LIO in "b".
  const turn1 = view({ escalation: 3, influence: [...closed, { country: "b", lio: 1, sae: 0 }] });
  tracker.beforeAnswer("lio", turn1);
  tracker.beforeAnswer("sae", turn1);
  tracker.beforeAnswer("lio", turn1);
  tracker.observe(frame(view({ turn: 2, escalation: 2 }), [gapOf("lio"), gapOf("sae", 2, 1)]));
  // Turn 2: Escalation climbs to 6, a crisis drops it to 3, and LIO, with a target, ends short.
  tracker.beforeAnswer("lio", view({ turn: 2, escalation: 2, influence: [{ country: "b", lio: 0, sae: 1 }] }));
  tracker.observe(frame(view({ turn: 2, escalation: 5 }), [{ kind: "escalationChanged", from: 2, to: 5 }]));
  const crisis = [
    { kind: "escalationChanged", from: 5, to: 6 },
    { kind: "escalationCrisis", side: "sae", value: 4 },
    { kind: "escalationChanged", from: 6, to: 3 },
    gapOf("lio"),
  ];
  tracker.observe(frame(view({ turn: 3, escalation: 2 }), crisis));
  const { gaps, gap } = tracker.finish();
  assert.equal(gap, 1);
  assert.deepEqual(gaps, [
    { side: "lio", turn: 1, required: 2, spent: 0, highest: 3, crisis: false, noTarget: true },
    { side: "sae", turn: 1, required: 2, spent: 1, highest: 3, crisis: false, noTarget: false },
    { side: "lio", turn: 2, required: 2, spent: 0, highest: 6, crisis: true, noTarget: false },
  ]);
});

test("a side that never answered in a turn is not counted as having no target; no Credibility, no entries", () => {
  const tracker = credibilityTracker(view());
  tracker.observe(frame(view({ turn: 2 }), [gapOf("sae")]));
  assert.equal(tracker.finish().gaps[0].noTarget, false);
  const off = credibilityTracker(view({ credibility: null }));
  off.beforeAnswer("lio", view());
  off.observe(frame(view({ turn: 2 }), [gapOf("lio")]));
  assert.equal(off.finish(), null);
});

test("the report's Credibility numbers add the gaps up by side, and say what each would have been", () => {
  const entry = (side, turn, highest, crisis, noTarget) => ({
    side,
    turn,
    required: 2,
    spent: 0,
    highest,
    crisis,
    noTarget,
  });
  const games = [
    { credibility: { ...TABLE, gaps: [entry("lio", 2, 4, false, true), entry("lio", 3, 6, true, false)] } },
    { credibility: { ...TABLE, gaps: [entry("sae", 5, 3, false, false)] } },
    { credibility: { ...TABLE, gaps: [] } },
    { credibility: null },
  ];
  const n = credibilityNumbers(games);
  assert.equal(n.games, 3, "the game without Credibility is left out");
  assert.equal(n.gamesWithGap, 2);
  assert.equal(n.averageMove, 0.33, "LIO's two gaps +2, SAE's one -1, over 3 games");
  assert.deepEqual(n.lio, { gaps: 2, noTarget: 1, crisisTurn: 1, zeroAtHighest: 1, byRequired: { 2: 2 } });
  assert.deepEqual(n.sae, { gaps: 1, noTarget: 0, crisisTurn: 0, zeroAtHighest: 0, byRequired: { 2: 1 } });
  assert.equal(credibilityNumbers([{ credibility: null }, {}]), undefined);
  const [title, header, lio] = credibilityLines(n);
  assert.match(title, /3 games, 2 with a gap; gaps moved the track 0.33 a game/);
  assert.equal(header.length, lio.length);
  assert.deepEqual(lio, ["LIO", 2, 1, 1, 1, "2: 2"]);
});

test("on the shipped map, regions, crises and credibility gaps, less what the cap held back, add up to the track's move", () => {
  assert.notEqual(scenarioConfig("six-region").setup.map.scoring.maxMove, undefined, "the shipped map has the cap");
  assert.notEqual(scenarioConfig("six-region").setup.map.credibility, undefined, "the shipped map has Credibility");
  // A game played to the last turn with a winner and one gap, LIO's then SAE's, as the gap tracker saw it: the first of
  // seed b34, whichever games a card change leaves (#1106). What the score summary makes of it is what is asserted.
  const config = balanceConfig({ scenario: "six-region" });
  const played = [];
  const gameAt = (i) => (played[i] ??= playBalanceGame("b34", i, config));
  for (const [side, moved] of [
    ["lio", 1],
    ["sae", -1],
  ]) {
    const game = firstThat(
      `game of seed b34 won at the turn limit with one gap, ${side}'s`,
      300,
      gameAt,
      ({ status, credibility }) =>
        status.reason === "turnLimitReached" &&
        status.winner !== null &&
        credibility.gaps.length === 1 &&
        credibility.gaps[0].side === side,
    );
    assert.equal(game.score.how, "ahead");
    assert.equal(game.score.credibilityMoves, moved);
    const { start, rows, crisisMoves, credibilityMoves: gaps, cardMoves, capHeld } = game.score;
    const sum = start + rows.reduce((n, r) => n + r.sae - r.lio, 0) + crisisMoves + gaps + cardMoves - capHeld;
    assert.equal(game.score.final, sum, `${side}'s gap: the gap's move is part of the sum`);
    assert.equal(game.credibility.gaps.length, game.credibilityGaps.lio + game.credibilityGaps.sae);
  }
});

test("a run on the shipped map prints the gaps' moves and the Credibility section", () => {
  const stats = runBalance({ scenario: "six-region", games: 2, seed: "b34" });
  assert.equal(typeof stats.score.moves.credibility, "number");
  assert.equal(stats.credibility.games, 2);
  const text = formatText(stats, "T");
  assert.match(text, /by credibility gaps -?\d/);
  assert.match(text, /Credibility gaps \(2 games/);
  assert.doesNotMatch(formatText(runBalance({ scenario: "first-deck", games: 1, seed: "b34" }), "T"), /no target/);
});
