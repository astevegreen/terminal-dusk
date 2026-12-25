// Test helper: runs a six-region card test with the score track starting at `score`, to show what a card that moves
// the score does a step from a side's end (LIO's is -20, SAE's +20). The scenario's own start is put back afterwards.
import { SIX_REGION_MAP_SCENARIO } from "../sixRegionMapScenario.ts";

export function atScore<T>(score: number, run: () => T): T {
  const { track } = SIX_REGION_MAP_SCENARIO.map!.scoring!;
  const { start } = track;
  track.start = score;
  try {
    return run();
  } finally {
    track.start = start;
  }
}
