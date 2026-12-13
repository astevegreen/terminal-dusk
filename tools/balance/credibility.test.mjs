// Credibility in the balance tool (#1068): a numbers file's `credibility` table turns Credibility on for one run, the
// report counts each side's credibility gaps, and a game a gap ended at the track's end is told apart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceConfig, scenarioConfig } from "./config.mjs";
import { applyNumbers, numbersError } from "./numbers.mjs";
import { playBalanceGame, trackEndCause } from "./play.mjs";
import { formatText } from "./report.mjs";
import { runBalance } from "./run.mjs";

/** Made-up numbers for the tool's checks only. */
const CREDIBILITY = {
  bands: [
    { from: 0, required: 3 },
    { from: 3, required: 1 },
  ],
  gap: 2,
};
const sixMap = () => scenarioConfig("six-region").setup.map;

test("a numbers file's credibility table is laid over the map for the run", () => {
  const config = applyNumbers(scenarioConfig("six-region"), { credibility: CREDIBILITY });
  assert.deepEqual(config.setup.map.credibility, CREDIBILITY);
  assert.notDeepEqual(
    scenarioConfig("six-region").setup.map.credibility,
    CREDIBILITY,
    "the scenario's own table stays",
  );
});

test("a numbers file's credibility table must be { bands, gap }", () => {
  assert.equal(numbersError({ credibility: CREDIBILITY }, sixMap()), null);
  assert.match(numbersError({ credibility: 3 }, sixMap()), /"credibility" must be \{ bands, gap \}/);
  assert.match(numbersError({ credibility: { bands: [], gap: 2 } }, sixMap()), /at least one band/);
  assert.match(numbersError({ credibility: { ...CREDIBILITY, extra: 1 } }, sixMap()), /another key "extra"/);
});

test("a game with Credibility on counts each side's gaps; with it off there are none", () => {
  const on = balanceConfig({ scenario: "2025-2027", numbers: { credibility: CREDIBILITY } });
  // Game 2: game 0 until the bid's winner chose its order (#1097), which changes every opening; game 1 until the AI's
  // guess kept to the eras already started (#1162), which moved every game; game 1 then had no gap.
  const game = playBalanceGame("cred", 2, on);
  assert.equal(game.status.kind, "over");
  assert.ok(
    game.credibilityGaps.lio + game.credibilityGaps.sae > 0,
    "Easy players often spend nothing on interventions",
  );
  // The shipped scenarios play with Credibility on since #1071 (2 a turn at Escalation 0-4 since #1099); Credibility
  // off is a config whose map has no table.
  const base = balanceConfig({ scenario: "2025-2027" });
  const map = { ...base.setup.map };
  delete map.credibility;
  const off = playBalanceGame("cred", 2, { ...base, setup: { ...base.setup, map } });
  assert.deepEqual(off.credibilityGaps, { lio: 0, sae: 0 });
});

test("the report prints the gaps for a run with Credibility on, and not for one without", () => {
  const options = { scenario: "2025-2027", games: 1, seed: "cred", tiers: { lio: "easy", sae: "easy" } };
  const on = runBalance({ ...options, numbers: { credibility: CREDIBILITY } });
  assert.match(formatText(on), /Credibility gaps: LIO \d+, SAE \d+\./);
  // The test map has no Credibility table, so its run has no gaps to report.
  assert.doesNotMatch(formatText(runBalance({ ...options, scenario: "test-map" })), /Credibility gaps/);
  assert.match(formatText(runBalance(options)), /Credibility gaps/, "the shipped table is on without a numbers file");
});

test("a track end right after a credibility gap is put down to Credibility", () => {
  const events = [
    { kind: "credibilityGap", side: "sae", spent: 0, required: 3 },
    { kind: "scoreChanged", from: -19, to: -20 },
  ];
  assert.equal(trackEndCause(events), "credibility");
});
