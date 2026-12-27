// The game a tutorial lesson coaches (#640; docs/design/tutorial.md): one real game on the six-region map, the
// learner as LIO, with the lesson's first cards stacked on the draw pile (Setup.deckTop, #637). It is the base game, so
// everybody plays on past Era 1 (owner, 27 Dec 2026: "let's make the whole game available for free").
import type { Lesson } from "@terminal-dusk/content";
import { sixRegionMapConfig } from "../firstDeck.ts";
import type { MatchConfig } from "../types.ts";

/** The match config for `lesson`: a fresh object each call, sharing nothing with the lesson. */
export function tutorialConfig(lesson: Lesson): MatchConfig {
  return {
    matchId: `tutorial-${lesson.id}`,
    players: { lio: "player-lio", sae: "player-sae" },
    setup: { ...sixRegionMapConfig().setup, deckTop: [...lesson.deckTop] },
  };
}
