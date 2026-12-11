// Some random games end by a resignation or a time-out, through the engine's own system answers, so the checks that
// nothing stays in force once a game is over (expiryChecks.ts) see those endings as well as the track's end and the
// turn limit. Decision (architect): a separate seeded stream picks the games and the cut, so every game plays exactly as
// playFuzzGame plays it up to the cut, and playFuzzGame's other callers are unchanged.
import { pendingFor, SIDES } from "@terminal-dusk/engine";
import type { Answer, GameState } from "@terminal-dusk/engine";
import { playFuzzGame, ruleset } from "./play.ts";
import type { Chooser, Played } from "./play.ts";
import { seededRng } from "./random.ts";

/** One game in this many ends early, by a resignation or a time-out. */
export const ENDING_SHARE = 10;
/** The cut comes at one of the first this many answers; a game that ends sooner plays to its own end. */
export const MAX_CUT = 40;

/** The answer index at which game `game` ends early, or null when it plays to its end. */
export function cutOf(game: number): number | null {
  // Mixed, not offset: mulberry32's state moves in fixed steps, so game + k could share a stretch with game k's stream.
  const rng = seededRng((game ^ 0x5bd1e995) >>> 0);
  if (rng.int(ENDING_SHARE) !== 0) return null;
  // One cut in four is the game's first answer, while both sides wait to open turn 1, so draws on time turn up too.
  return rng.int(4) === 0 ? 0 : rng.int(MAX_CUT);
}

/**
 * The system answers that can end `state` now: either side resigning, and a time-out of the side that is waiting,
 * or a draw on time when both are.
 */
export function endingsFor(state: GameState): Answer[] {
  const waiting = SIDES.filter((side) => pendingFor(state, side) !== null);
  const endings: Answer[] = SIDES.map((side) => ({ system: "resign", side }));
  // Both late at once is a draw (docs/design/core-loop.md), so while both wait the only time-out is the draw.
  if (waiting.length === SIDES.length) endings.push({ system: "timeout", side: "both" });
  else for (const side of waiting) endings.push({ system: "timeout", side });
  return endings;
}

/** `choose`, but at game `game`'s cut (cutOf) it answers with one of the endings, picked from a stream of its own. */
export function endingChooser(choose: Chooser, game: number): Chooser {
  const cut = cutOf(game);
  if (cut === null) return choose;
  const pick = seededRng((game ^ 0x27d4eb2f) >>> 0);
  let answered = 0;
  return (state) => {
    if (answered++ !== cut) return choose(state);
    // A resignation or a time-out, even odds; then one of that kind. Either side may always resign.
    const endings = endingsFor(state);
    const kind = pick.int(2) === 0 ? "resign" : "timeout";
    const ofKind = endings.filter((e) => "system" in e && e.system === kind);
    const from = ofKind.length > 0 ? ofKind : endings;
    return from[pick.int(from.length)]!;
  };
}

/** Fuzz game `game`, ended early by a resignation or a time-out when cutOf says so. */
export function playEndingGame(game: number): Played {
  return playFuzzGame(game, ruleset, "playEndingGame", undefined, (choose) => endingChooser(choose, game));
}
