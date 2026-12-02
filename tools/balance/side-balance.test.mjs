// The side-balance report (#689) on hand-made finished games: results by side, rating moves by side, the sample line,
// and that it reads results only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { formatSideBalance, parseArgs, readRows, sampleLine, sideBalance } from "./side-balance.mjs";

const FIXTURE = path.join(import.meta.dirname, "fixtures", "side-balance-games.json");
const stats = () => sideBalance(readRows(FIXTURE));

test("counts wins, losses and draws by side for finished ranked games only", () => {
  const s = stats();
  assert.equal(s.games, 4);
  assert.equal(s.skipped, 2);
  assert.deepEqual([s.sides.lio.wins, s.sides.lio.losses, s.sides.lio.draws], [1, 2, 1]);
  assert.deepEqual([s.sides.sae.wins, s.sides.sae.losses, s.sides.sae.draws], [2, 1, 1]);
});

test("prints the share of games each side wins, draws counting as games", () => {
  const s = stats();
  assert.equal(s.sides.lio.winShare, 0.25);
  assert.equal(s.sides.sae.winShare, 0.5);
});

test("averages how the rating moved for the player on each side", () => {
  const s = stats();
  // LIO players: a +50 (g1), b -50 (g2), c -10 (g3); g4 has no rating rows. SAE: b -50, c +60, a +10.
  assert.equal(s.sides.lio.ratedGames, 3);
  assert.equal(s.sides.lio.averageRatingChange, -3.33);
  assert.equal(s.sides.sae.averageRatingChange, 6.67);
});

test("a private or unfinished game is never counted, and a repeated row counts once", () => {
  const s = sideBalance({
    matches: [
      { match_id: "x", lio_player: "a", sae_player: "b", ranked: true, status: { kind: "over", winner: "lio" } },
      { match_id: "x", lio_player: "a", sae_player: "b", ranked: true, status: { kind: "over", winner: "lio" } },
      { match_id: "y", lio_player: "a", sae_player: "b", status: { kind: "over", winner: "lio" } },
    ],
  });
  assert.equal(s.games, 1);
  assert.equal(s.skipped, 2);
  assert.equal(s.sides.lio.averageRatingChange, null);
});

test("with no games the report says there is nothing to say and shows no share", () => {
  const s = sideBalance({ matches: [] });
  assert.equal(s.sides.lio.winShare, null);
  assert.match(sampleLine(s), /0 finished ranked games/);
});

test("the sample line prints the number of games and a margin, and no verdict without an owner threshold", () => {
  const line = sampleLine(stats());
  assert.match(line, /4 finished ranked games/);
  assert.match(line, /49 percentage points/);
  assert.match(line, /No threshold/);
  assert.doesNotMatch(line, /large enough|too few|too small/i);
});

test("with the owner's threshold the line says how many more games are needed, or that it is reached", () => {
  assert.match(sampleLine(stats(), 100), /4 of the 100 games the owner set: 96 more are needed/);
  assert.match(sampleLine(stats(), 4), /threshold is reached/);
});

test("the text report lays out one row per side and never prints a seed", () => {
  const text = formatSideBalance(stats());
  assert.match(text, /^Side balance: 4 finished ranked games \(2 rows skipped/);
  assert.match(text, /LIO\s+1\s+2\s+1\s+0\.250\s+-3\.33\s+3/);
  assert.match(text, /SAE\s+2\s+1\s+1\s+0\.500\s+\+6\.67\s+3/);
  assert.doesNotMatch(text, /must-never-show/);
  assert.doesNotMatch(JSON.stringify(stats()), /must-never-show/);
});

test("the command prints the report for a file, and refuses a missing file or a bad option", () => {
  const script = path.join(import.meta.dirname, "side-balance.mjs");
  const out = execFileSync(process.execPath, [script, FIXTURE, "--enough", "10"], { encoding: "utf8" });
  assert.match(out, /4 of the 10 games the owner set: 6 more are needed/);
  assert.throws(() => readRows(path.join(import.meta.dirname, "no-such-file.json")), /Cannot read/);
  assert.throws(() => parseArgs([FIXTURE, "--enough", "0"]), /positive whole number/);
  assert.throws(() => parseArgs([]), /Name the file/);
  assert.deepEqual(parseArgs([FIXTURE, "--json"]), { file: FIXTURE, enough: null, json: true });
});
