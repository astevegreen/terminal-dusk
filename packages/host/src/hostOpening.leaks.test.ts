// The opening's bid through the host (#1073): a side's secret Contingency bid shows in no frame but its own, and the
// public match record does not show it either, until both bids are in and the reveal tells them to everyone.
import { scenarioSetup, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { pendingFor } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hostCreate } from "./hostCreate.ts";
import { hostSubmit } from "./hostSubmit.ts";
import { makeConfig, NOW, ruleset, SEED } from "./test/match.ts";
import type { HostResult, MatchConfig } from "./types.ts";

/** The host test match on the content test map, with a made-up opening, and no later era. */
function openingConfig(): MatchConfig {
  const config = makeConfig();
  const setup = { ...config.setup };
  delete setup.eras;
  const map = scenarioSetup(TEST_MAP_SCENARIO).map!;
  const opening = { influence: 2, countries: { lio: ["test-a2"], sae: ["test-e2"] } };
  return { ...config, setup: { ...setup, firstEra: "era-1", map: { ...map, opening } } };
}

function started(): HostResult {
  const r = hostCreate(ruleset, openingConfig(), SEED, NOW);
  if (!r.ok) throw new Error(`hostCreate failed: ${r.error.code}`);
  return r.value;
}

/** `side` bids `value`, through the host. */
function bid(host: HostResult, side: Side, value: number): HostResult {
  const decision = pendingFor(host.secret.state, side)!;
  const submission = {
    player: host.record.players[side],
    expectedSeq: host.record.seq,
    decisionId: decision.id,
    value: { kind: "bidContingency", value } as const,
  };
  const r = hostSubmit(ruleset, host.record, host.secret, submission, NOW);
  if (!r.ok) throw new Error(`hostSubmit failed: ${r.error.code}`);
  return r.value;
}

describe("the opening's bid through the host", () => {
  it("starts the match on the bid, for both sides", () => {
    const host = started();
    expect(host.frames.lio.decision?.kind).toBe("bidContingency");
    expect(host.frames.sae.decision?.kind).toBe("bidContingency");
  });

  for (const first of ["lio", "sae"] as const) {
    it(`after ${first} bids, the rival's and the spectator's frames and the record are the same whatever it bid`, () => {
      const other = first === "lio" ? "sae" : "lio";
      const seen = (value: number) => {
        const after = bid(started(), first, value);
        return JSON.stringify([after.frames[other], after.frames.spectator, after.record]);
      };
      const once = seen(1);
      for (const value of [2, 3, 4, 5, 6]) expect(seen(value)).toBe(once);
    });
  }

  it("shows the bidding side its own bid until the reveal, then tells both bids to everyone", () => {
    const half = bid(started(), "lio", 5);
    expect(JSON.stringify(half.frames.lio)).toContain('"bidContingency","value":5');
    const both = bid(half, "sae", 2);
    // LIO bid higher, so it is asked whether it places first or second (#1097); everyone sees that it is asked.
    for (const viewer of ["lio", "sae", "spectator"] as const) {
      expect(both.frames[viewer].view.public.pending.map((d) => d.kind)).toEqual(["openingOrder"]);
    }
    expect(both.frames.lio.decision?.kind).toBe("openingOrder");
    expect(both.frames.sae.decision).toBeNull();
  });
});
