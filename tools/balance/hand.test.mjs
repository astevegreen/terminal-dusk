// The owner's test game (#1106, answer 6) played AI against AI through the host: hands of 6, a lead card and 3
// plays. A few seeded games that prove it deals, refills and finishes; no verdict on balance.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hostCreate, hostSubmit } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapHandsConfig } from "@terminal-dusk/host/first-deck";
import { balanceConfig } from "./config.mjs";
import { SIDES, TIERS } from "./play.mjs";
import { parseArgs, reportTitle, runBalance } from "./run.mjs";

/** Plays one game to its end, counting per turn each side's lead card picks and plays, and each hand as turns start. */
function play(tier, seed, aiSeed) {
  const created = hostCreate(firstDeckRuleset, { ...sixRegionMapHandsConfig(6, 3), matchId: seed }, seed, 0);
  assert.ok(created.ok);
  let { record, secret, frames } = created.value;
  const players = {
    lio: TIERS[tier](firstDeckRuleset, "lio", aiSeed),
    sae: TIERS[tier](firstDeckRuleset, "sae", aiSeed + 1),
  };
  const turns = new Map();
  let answers = 0;
  while (record.status.kind !== "over") {
    assert.ok(++answers < 10_000, "the game does not end");
    const side = SIDES.find((s) => frames[s].decision !== null);
    const { view, decision } = frames[side];
    const { turn } = view.public;
    // The turn's first card pick, a lead card, comes after the refill and before any card leaves a hand.
    if (!turns.has(turn) && decision.kind === "chooseCard") {
      turns.set(turn, { hands: { ...view.counts.hands }, lead: { lio: 0, sae: 0 }, plays: { lio: 0, sae: 0 } });
    }
    const value = players[side](view);
    const seen = turns.get(turn);
    // Later card picks of the turn are an event's discards.
    if (value.kind === "chooseCard" && view.public.playsMade === 0 && seen.plays.lio + seen.plays.sae === 0) {
      seen.lead[side] += 1;
    }
    if (value.kind === "playCardAs") seen.plays[side] += 1;
    const out = hostSubmit(
      firstDeckRuleset,
      record,
      secret,
      { player: record.players[side], expectedSeq: record.seq, decisionId: decision.id, value },
      0,
    );
    assert.ok(out.ok, JSON.stringify(out.error));
    ({ record, secret, frames } = out.value);
    // A side an event left with no card passes its play instead.
    for (const event of frames.spectator.events)
      if (event.kind === "playPassed") turns.get(turn).plays[event.side] += 1;
  }
  return { status: record.status, endTurn: frames.spectator.view.public.turn, turns };
}

test("seeded AI games deal 6, refill to 6, take a lead card and 3 plays each turn, and finish", () => {
  const games = [
    ["easy", "hands-a", 0],
    ["easy", "hands-b", 2],
    ["easy", "hands-c", 4],
    ["medium", "hands-d", 6],
    ["medium", "hands-e", 8],
  ].map(([tier, seed, aiSeed]) => play(tier, seed, aiSeed));
  for (const game of games) {
    assert.equal(game.status.kind, "over");
    for (const [turn, { hands, lead, plays }] of game.turns) {
      assert.deepEqual(hands, { lio: 6, sae: 6 }, `turn ${turn}`);
      // The game can end partway through its last turn (a track end), so only the earlier turns are whole.
      if (turn === game.endTurn) continue;
      assert.deepEqual(lead, { lio: 1, sae: 1 }, `turn ${turn}`);
      for (const side of SIDES) assert.ok(plays[side] >= 3, `turn ${turn}, ${side}: ${plays[side]} plays`);
    }
  }
  const whole = games.filter((game) => game.status.reason === "turnLimitReached");
  assert.ok(whole.length > 0, "no game ran the whole 10 turns");
  assert.equal(whole[0].endTurn, 10);
  assert.equal(whole[0].turns.size, 10);
});

test("--hand sets the hand size for the run only, and the report says so", () => {
  const options = parseArgs(["--scenario", "six-region", "--hand", "6", "--plays", "3", "--games", "1"]);
  assert.equal(options.hand, 6);
  assert.equal(balanceConfig(options).setup.handSize, 6);
  assert.equal(balanceConfig({ scenario: "six-region" }).setup.handSize, 8);
  const stats = runBalance(options);
  assert.equal(stats.setup.handSize, 6);
  assert.match(reportTitle("six-region", "s", stats.setup), /hands of 6, 3 plays per turn/);
  assert.equal(runBalance({ scenario: "six-region", games: 1, seed: "s" }).setup.handSize, undefined);
});

test("--hand refuses what is not a positive whole number, and the host refuses a hand too small for the plays", () => {
  assert.throws(() => parseArgs(["--hand", "0"]), /--hand must be a positive whole number/);
  assert.throws(() => runBalance({ scenario: "six-region", games: 1, seed: "s", hand: 3, plays: 3 }), /invalidSetup/);
});
