// The six-region game's first frame for LIO, from a local match with a fixed seed (not a test file: only *.e2e.ts
// files are tests). The test pages draw the real screen from it: vsAiPage.tsx (strip/, cards/) and turn/turn.tsx.
import type { Frame } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { createLocalMatch } from "../src/transport/localMatch.ts";

export function firstFrame(): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "0123456789abcdef", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let frame: Frame | null = null;
  made.value.transportFor("lio").subscribe((f) => {
    frame = f;
  });
  if (frame === null) throw new Error("no frame");
  return frame;
}
