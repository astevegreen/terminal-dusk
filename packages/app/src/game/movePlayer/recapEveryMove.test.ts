// Every move of the rival that changed something the player can see is told, once, also when several end before the
// screen stands still (owner, 24 Dec 2026: the recap stays until tapped away or the rival moves again). Counted over
// whole games on the six-region map, against the game's own events.
// Known games, played on the frozen deck (host/src/test/frozenDeck.ts), so a card change does not move them (#1106).
// Imported first: it puts that deck in place before anything reads one.
import "@terminal-dusk/host/test/frozen-deck";
import type { Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { beforeAll, describe, expect, it } from "vitest";
import { wholeGame } from "./test/recapGames.ts";
import { changedShownAgain, miscounted, miscredited, owed, recapsOn, toldBy } from "./test/recapTally.ts";
import type { Screening } from "./test/recapTally.ts";

const GAMES_MS = 120_000;
const SEEDS = ["a", "b", "six-region-lio", "recap-2", "recap-3", "recap-4", "c", "d"];

type Game = { name: string; rival: Side; frames: Frame[] };
const games: Game[] = [];
beforeAll(async () => {
  for (const seed of SEEDS)
    for (const human of ["lio", "sae"] as const)
      games.push({
        name: `${seed} ${human}`,
        rival: human === "lio" ? "sae" : "lio",
        frames: await wholeGame(seed, human),
      });
}, GAMES_MS);

/** What is wrong with the recaps of `game`, its frames coming as `how` says. */
function wrongIn({ name, rival, frames }: Game, how: Screening): string[] {
  const tally = owed(frames, rival);
  const recaps = recapsOn(frames, how);
  const told = toldBy(recaps, rival, new Set(tally.may.keys()));
  const wrong = [...miscounted(tally, told), ...miscredited(recaps, frames, rival)];
  return wrong.map((line) => `${name}: ${line}`);
}

/**
 * One online poll is left that loses a placement: it brings the player's last action, the rival's turn-end reaction and
 * an era's scoring at once, its reaction having fired in the poll before, so the frames can't tell whose the points were
 * (docs/follow-ups.md).
 */
const ONLINE_UNTOLD = ["six-region-lio sae: placed in Kyrgyzstan: told 0, owed 1 to 1"];

describe("every move of the rival's is told once, under the card that made it", () => {
  // "each" is Instant and reduced motion; "watched" and "skipped" a playing speed, the rival answering faster than a
  // beat; "atOnce" the same at Instant, all in one render.
  it.each<Screening>(["each", "watched", "skipped", "atOnce"])(
    "when the frames come %s",
    (how) => {
      expect(games.flatMap((game) => wrongIn(game, how))).toEqual([]);
    },
    GAMES_MS,
  );

  it(
    "when an online game's polls bring several steps in a frame",
    () => {
      expect(games.flatMap((game) => wrongIn(game, "polled"))).toEqual(ONLINE_UNTOLD);
    },
    GAMES_MS,
  );

  it(
    "after a reload, from the step the screen opened on",
    () => {
      const wrong = games.flatMap(({ name, rival, frames }) =>
        frames.flatMap((frame, from) => {
          // Opened while the game waits for the rival, the screen gets the rest of its move.
          if (from === 0 || frame.decision !== null) return [];
          const end = frames.findIndex((f, at) => at > from && f.decision !== null);
          const rest = frames.slice(from, end < 0 ? frames.length : end + 1);
          const must = owed(rest, rival).must;
          const may = owed(frames.slice(from - 1, from + rest.length), rival).may;
          const told = toldBy(recapsOn(rest, "watched"), rival, new Set(may.keys()));
          return miscounted({ must, may }, told).map((line) => `${name} from step ${frame.seq}: ${line}`);
        }),
      );
      expect(wrong).toEqual([]);
    },
    GAMES_MS,
  );

  it(
    'keeps the same lines through "Show again", also on a screen opened part way through a move',
    () => {
      const wrong = games.flatMap(({ name, frames }) => {
        const opened = frames.flatMap((frame, from) => {
          if (from === 0 || frame.decision !== null) return [];
          const end = frames.findIndex((f, at) => at > from && f.decision !== null);
          return changedShownAgain(frames.slice(from, end < 0 ? frames.length : end + 1));
        });
        return [...changedShownAgain(frames), ...opened].map((line) => `${name} ${line}`);
      });
      expect(wrong).toEqual([]);
    },
    GAMES_MS,
  );
});

describe("the two games it was found in, both played by SAE", () => {
  const sae = (seed: string): Game => games.find((game) => game.name === `${seed} sae`)!;
  /** The recaps of the frames from step `from` to step `to`, the screen opened before them. */
  const recaps = (seed: string, from: number, to: number): string[] =>
    recapsOn(
      sae(seed).frames.filter((f) => f.seq >= from && f.seq <= to),
      "watched",
    ).flat();

  it("tells the rival's lead card that resolved just before the player's own (seed a, steps 19 to 21)", () => {
    expect(recaps("a", 18, 21)).toContainEqual(expect.stringMatching(/^LIO's lead card, /));
  });

  it("tells what the rival placed in reactions at a turn's end that then asked the player (seed recap-2)", () => {
    const lines = recaps("recap-2", 88, 92);
    expect(lines).toContainEqual(expect.stringMatching(/^Reactions \(.*\): Somalia \+1, Poland \+1, Lebanon \+1\.$/));
  });
});
