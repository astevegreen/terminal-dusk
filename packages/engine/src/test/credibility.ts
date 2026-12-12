// Test fixtures for Credibility (#1068, #1140) on the test map (test/map.ts): made-up numbers, shared by the
// Credibility unit tests.
import type { MapCredibility, MapScoring, SetupMap } from "../types.ts";
import { testMap } from "./map.ts";

/** A score track of 10 each way, every region worth 1, 2 and 3. */
export const SCORING: MapScoring = {
  track: { end: 10, start: 0 },
  regions: testMap().regions.map((r) => ({ region: r.id, present: 1, ahead: 2, all: 3 })),
};

/** Made-up numbers: 3 below Escalation 3, 1 from 3, 0 from 5; a gap moves the track 2. */
export const CRED: MapCredibility = {
  bands: [
    { from: 0, required: 3 },
    { from: 3, required: 1 },
    { from: 5, required: 0 },
  ],
  gap: 2,
};

/** The test map with the score track and Credibility, changed by `extra`. */
export const credMap = (extra: Partial<SetupMap> = {}): SetupMap => ({
  ...testMap(),
  scoring: SCORING,
  credibility: CRED,
  ...extra,
});
