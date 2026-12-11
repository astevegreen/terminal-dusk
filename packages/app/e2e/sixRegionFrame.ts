// The six-region game's first frame of turn 1 for LIO, from a local match with a fixed seed (not a test file: only
// *.e2e.ts files are tests). The test pages draw the real screen from it: vsAiPage.tsx (strip/, cards/) and
// turn/turn.tsx. The opening before turn 1 (#1073) is played first, so the hands are dealt.
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { openingMoves } from "../src/test/openingBid.ts";
import { createLocalMatch } from "../src/transport/localMatch.ts";
import type { LocalMatch } from "../src/transport/localMatch.ts";

function make(): LocalMatch {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "0123456789abcdef", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  return made.value;
}

export function firstFrame(): Frame {
  const match = make();
  const restored = match.restore(openingMoves(make));
  if (!restored.ok) throw new Error(restored.error.code);
  let frame: Frame | null = null;
  match.transportFor("lio").subscribe((f) => {
    frame = f;
  })();
  if (frame === null) throw new Error("no frame");
  return frame;
}
