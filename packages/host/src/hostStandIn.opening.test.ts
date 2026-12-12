// The stand-in's cover after a missed bid ends when the opening ends (owner, 12 Dec 2026, #1105; #1140): the opening
// is before turn 1, so the late player is back for turn 1's first decision with a fresh deadline. Every answer the
// host makes carries the engine's standIn mark (Credibility excuses a turn the game played for a side after the
// opening). Built on the content test map with a made-up opening, as hostOpening.leaks.test.ts is.
import { scenarioSetup, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { pendingFor } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hostCreate } from "./hostCreate.ts";
import { clockOf, DAY, lioToPlay, swept } from "./test/clock.ts";
import { makeConfig, NOW, ruleset, SEED } from "./test/match.ts";
import { accept, submissionFor } from "./test/play.ts";
import type { HostResult, MatchConfig } from "./types.ts";

/** The host test match on the content test map, with a made-up opening, no later era, under "defaultAnswer". */
function openingMatch(): HostResult {
  const config = makeConfig();
  const setup = { ...config.setup };
  delete setup.eras;
  const map = scenarioSetup(TEST_MAP_SCENARIO).map!;
  const opening = { influence: 2, countries: { lio: ["test-a2"], sae: ["test-e2"] } };
  const withOpening: MatchConfig = {
    ...config,
    deadline: { rule: "defaultAnswer", days: 1 },
    setup: { ...setup, firstEra: "era-1", map: { ...map, opening } },
  };
  const r = hostCreate(ruleset, withOpening, SEED, NOW);
  if (!r.ok) throw new Error(`hostCreate failed: ${r.error.code}`);
  return r.value;
}

/**
 * SAE bids 6 at NOW + 1 (so the bid is no tie: the host bids LIO's lowest) and answers its own opening decisions as
 * they come; LIO never answers, so the host answers for it from its bid deadline on. Returns the match once the opening is over, and the time then.
 */
function lioMissesTheBid(): { host: HostResult; now: number } {
  let host = openingMatch();
  host = accept(host, submissionFor(host, "sae", 5), NOW + 1);
  let now = NOW + DAY;
  for (let i = 0; i < 20 && host.secret.state.public.opening !== undefined; i++) {
    if (pendingFor(host.secret.state, "sae") !== null) host = accept(host, submissionFor(host, "sae"), now);
    else host = swept(host, now);
    now += 1;
  }
  if (host.secret.state.public.opening !== undefined) throw new Error("the opening did not end");
  return { host, now };
}

describe("a missed bid: the stand-in covers the opening only", () => {
  it("LIO is back for turn 1's first decision, uncovered, with a fresh deadline, and may answer it itself", () => {
    const { host, now } = lioMissesTheBid();
    expect(host.secret.state.public.turn).toBe(1);
    expect(pendingFor(host.secret.state, "lio")?.kind).toBe("chooseCard");
    const clock = clockOf(host);
    expect(clock.covering?.lio).toBeNull();
    expect(clock.deadlines.lio).toBeGreaterThan(now);
    expect(accept(host, submissionFor(host, "lio"), now).secret.log.at(-1)?.side).toBe("lio");
  });

  it("the host made LIO's bid and every LIO answer of the opening, each with the standIn mark", () => {
    const { host } = lioMissesTheBid();
    const lio = host.secret.log.filter((a) => a.side === "lio");
    expect(lio.length).toBeGreaterThan(0);
    for (const answer of lio) expect("standIn" in answer && answer.standIn).toBe(true);
    const sae = host.secret.log.filter((a) => a.side === "sae");
    for (const answer of sae) expect("standIn" in answer).toBe(false);
  });
});

describe("a deadline missed after the opening: the cover lasts the rest of the turn, as before", () => {
  it("the covering mark names the turn, and the host's answers carry the standIn mark", () => {
    const host = lioToPlay("defaultAnswer");
    const covered = swept(host, NOW + 2 + DAY);
    expect(clockOf(covered).covering?.lio).toBe(1);
    const made = covered.secret.log.slice(host.secret.log.length);
    expect(made.length).toBeGreaterThan(0);
    for (const answer of made) expect("standIn" in answer && answer.standIn).toBe(true);
  });
});
