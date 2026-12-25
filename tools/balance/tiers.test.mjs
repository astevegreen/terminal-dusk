// The per-side AI tier options --lio-tier and --sae-tier (A16, issue #455): parsing, refusals, and a small seeded run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createEasyPlayer, createMediumPlayer, noSafeCard } from "@terminal-dusk/ai";
import { isBattleground } from "@terminal-dusk/engine";
import { balanceConfig } from "./config.mjs";
import { countBySide, playBalanceGame } from "./play.mjs";
import { formatText } from "./report.mjs";
import { parseArgs, runBalance, sumBySide } from "./run.mjs";
import { firstThat } from "./search.mjs";

test("--lio-tier and --sae-tier parse into this run's tiers; a side left out stays Easy", () => {
  assert.deepEqual(parseArgs(["--lio-tier", "medium"]).tiers, { lio: "medium" });
  assert.deepEqual(parseArgs(["--sae-tier", "easy", "--lio-tier", "medium"]).tiers, { sae: "easy", lio: "medium" });
  assert.equal(parseArgs([]).tiers, undefined);
});

test("a tier that does not exist is refused with the allowed tiers and the usage line", () => {
  assert.throws(
    () => parseArgs(["--lio-tier", "expert"]),
    /--lio-tier must be one of easy, medium, hard, not "expert"[\s\S]*Usage:/,
  );
  assert.throws(() => parseArgs(["--sae-tier"]), /--sae-tier needs a value/);
});

test("a run without tiers has no tier line, so the default report is unchanged", () => {
  const stats = runBalance({ scenario: "test-map", games: 1, seed: "tiers-test" });
  assert.equal(stats.tiers, undefined);
  assert.doesNotMatch(formatText(stats), /Tiers:/);
});

/** Whether LIO, as Medium, had a card choice in every one of these games that was not its own crisis: a turn without
 *  one is a crisis it could not have avoided (the test below excuses it too). Asks only what LIO was offered. */
function lioNeverForced(run) {
  let forced = false;
  const createPlayer = (ruleset, side, playerSeed) => {
    if (side === "sae") return createEasyPlayer(ruleset, side, playerSeed);
    const medium = createMediumPlayer(ruleset, side, playerSeed);
    return (view) => {
      forced ||= noSafeCard(ruleset, view, side);
      return medium(view);
    };
  };
  const config = balanceConfig({ scenario: run.scenario });
  for (let i = 0; i < run.games && !forced; i++) playBalanceGame(run.seed, i, config, { createPlayer });
  return !forced;
}

test("a Medium-vs-Easy run reports the tiers and the crises each side caused, and Medium causes none", () => {
  const run = firstThat(
    "seed tiers-test-1 to -20 in whose six games LIO is never left only crises of its own to choose",
    20,
    (i) => ({ scenario: "test-map", games: 6, seed: `tiers-test-${i + 1}` }),
    lioNeverForced,
  );
  const stats = runBalance({ ...run, tiers: { lio: "medium", sae: "easy" } });
  assert.deepEqual(stats.tiers, { lio: "medium", sae: "easy" });
  assert.equal(stats.crises.lio, 0);
  assert.match(
    formatText(stats),
    /Tiers: LIO medium, SAE easy\. Escalation crises caused: LIO 0, SAE \d+\. Tech race attempts: LIO \d+, SAE \d+\./,
  );
});

test("the same seed and tiers give the same run", () => {
  const options = { scenario: "test-map", games: 3, seed: "tiers-same", tiers: { sae: "medium" } };
  assert.deepEqual(runBalance(options), runBalance(options));
});

/** How many crises (by the turn each came on) no forced turn explains: a forced turn excuses one crisis on or after it. */
function unexcusedCrises(crisisTurns, forcedTurns) {
  const forced = [...forcedTurns].sort((a, b) => a - b);
  let free = 0;
  let next = 0;
  let unexcused = 0;
  for (const turn of [...crisisTurns].sort((a, b) => a - b)) {
    while (next < forced.length && forced[next] <= turn) {
      free++;
      next++;
    }
    if (free > 0) free--;
    else unexcused++;
  }
  return unexcused;
}

test("a forced turn excuses only a crisis on or after it", () => {
  assert.equal(unexcusedCrises([], [3]), 0);
  assert.equal(unexcusedCrises([2], [3]), 1, "a crisis before the forced turn is Medium's");
  assert.equal(unexcusedCrises([3], [3]), 0);
  assert.equal(unexcusedCrises([4, 5], [3]), 1, "one forced turn excuses one crisis");
  assert.equal(unexcusedCrises([2, 4], [3, 3]), 1);
});

/**
 * One game of Medium as SAE against Easy. `forced` are the turns on which it was asked a card choice whose every answer
 * was its own crisis (noSafeCard). `taken` are its interventions that caused a crisis at once (Escalation 5, in a
 * battleground), each by its place among SAE's answers. With `holdBack`, that one answer is a placement instead, and
 * `forcedAfter` holds the turns of the card choices with no safe answer that came after it.
 */
function saeGame(seed, i, config, holdBack = null) {
  const forced = new Set();
  const forcedAfter = new Set();
  const taken = [];
  let asked = 0;
  const createPlayer = (ruleset, side, playerSeed) => {
    if (side === "lio") return createEasyPlayer(ruleset, side, playerSeed);
    const medium = createMediumPlayer(ruleset, side, playerSeed);
    return (view) => {
      const { turn, escalation } = view.public;
      const n = asked++;
      if (noSafeCard(ruleset, view, side)) {
        forced.add(turn);
        if (holdBack !== null && n > holdBack) forcedAfter.add(turn);
      }
      const answer = medium(view);
      if (n === holdBack) return { kind: "chooseAction", action: "place" };
      if (escalation === 5 && answer.action === "intervene" && isBattleground(view.public, answer.country)) {
        taken.push({ n, turn });
      }
      return answer;
    };
  };
  return { game: playBalanceGame(seed, i, config, { createPlayer }), forced, forcedAfter, taken };
}

/**
 * How many crises are Medium's own. A crisis it took by an intervention is left out only if `forcedLater` shows that,
 * held back from that one intervention, it had no safe card later the same turn: the crisis only came first. The rest
 * are excused by the forced turns as before.
 */
function ownCrises(crisisTurns, forcedTurns, taken, forcedLater) {
  const left = [...crisisTurns];
  for (const { n, turn } of taken) {
    const at = left.indexOf(turn);
    if (at >= 0 && forcedLater(n).has(turn)) left.splice(at, 1);
  }
  return unexcusedCrises(left, forcedTurns);
}

test("a crisis taken by an intervention is excused only if the same turn was forced without it", () => {
  const taken = [{ n: 3, turn: 2 }];
  assert.equal(
    ownCrises([2], [], taken, () => new Set([2])),
    0,
  );
  assert.equal(
    ownCrises([2], [], taken, () => new Set([4])),
    1,
    "a later turn forced without it proves nothing",
  );
  assert.equal(
    ownCrises([2, 4], [], taken, () => new Set([2, 4])),
    1,
    "it excuses only its own crisis",
  );
  assert.equal(
    ownCrises([2], [], [], () => new Set([2])),
    1,
    "a crisis that no intervention caused",
  );
});

test("Medium as SAE causes no crisis it could have avoided, on the test map and the six-region map", () => {
  // A crisis Medium could not avoid is left out: a turn where it was asked a card choice whose every answer was its own
  // crisis as its safety check sees it (noSafeCard), such as a hand of LIO's Desert Storm card and one other at
  // Escalation 4 (test-map game 3 of seed tiers-sae-3, #1104), or where it would have been asked one had it not taken
  // the crisis first, by an intervention at Escalation 5 (test-map game 1 of seed tiers-sae-8, since the card
  // overhaul's batch 5, #1106). Each such turn excuses one crisis. Any other crisis is Medium's: in six-region game 2 of
  // tiers-sae-3 it played that card for points, event after, and intervened (Escalation 3 to 4), so LIO's intervention
  // in the event and the card's +1 could take it to 6; Medium now prices that crisis at its action (eventRest.ts,
  // possibleEventCrises).
  for (const scenario of ["test-map", "six-region"]) {
    const config = balanceConfig({ scenario });
    for (const seed of ["tiers-sae-3", "tiers-sae-8"]) {
      for (let i = 0; i < 4; i++) {
        const { game, forced, taken } = saeGame(seed, i, config);
        const crisisTurns = game.crisisTurns.filter((c) => c.side === "sae").map((c) => c.turn);
        const forcedLater = (n) => saeGame(seed, i, config, n).forcedAfter;
        assert.equal(
          ownCrises(crisisTurns, [...forced], taken, forcedLater),
          0,
          `${scenario} ${seed} game ${i}: ${game.crises.sae} crises, forced on turns ${[...forced]}`,
        );
      }
    }
  }
});

// X15 (issue #472): the tier line also counts each side's tech race attempts, from the public events.
test("countBySide counts one kind of public event by the side it names, and ignores other kinds", () => {
  const events = [
    { kind: "techRaceAttempted", side: "lio" },
    { kind: "techRaceAttempted", side: "sae" },
    { kind: "techRaceAttempted", side: "lio" },
    { kind: "escalationCrisis", side: "lio" },
  ];
  assert.deepEqual(countBySide(events, "techRaceAttempted"), { lio: 2, sae: 1 });
  assert.deepEqual(countBySide(events, "escalationCrisis"), { lio: 1, sae: 0 });
  assert.deepEqual(countBySide([], "techRaceAttempted"), { lio: 0, sae: 0 });
});

test("a tiered run sums each game's tech race attempts by side", () => {
  const stats = runBalance({
    scenario: "six-region",
    games: 2,
    seed: "tiers-tech",
    tiers: { lio: "medium", sae: "medium" },
  });
  assert.deepEqual(Object.keys(stats.techRaces), ["lio", "sae"]);
  for (const n of Object.values(stats.techRaces)) assert.ok(Number.isInteger(n) && n >= 0);
});

test("sumBySide adds each game's counts by side, under the key asked for only", () => {
  const games = [
    { crises: { lio: 1, sae: 0 }, techRaces: { lio: 0, sae: 2 } },
    { crises: { lio: 0, sae: 0 }, techRaces: { lio: 3, sae: 1 } },
  ];
  assert.deepEqual(sumBySide(games, "techRaces"), { lio: 3, sae: 3 });
  assert.deepEqual(sumBySide(games, "crises"), { lio: 1, sae: 0 });
  assert.deepEqual(sumBySide([], "techRaces"), { lio: 0, sae: 0 });
});
