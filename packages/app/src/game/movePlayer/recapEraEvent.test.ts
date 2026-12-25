// September 11 in the recap (#1106): the event is told once, under its own name, with where the rival placed its
// points, to whichever side is reading and however the frames come. Played on the shipped deck, as the event is not in
// the frozen one; the games are searched for, so a card change needs no new seed found by hand.
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { beforeAll, describe, expect, it } from "vitest";
import { mapNames, SIDE_NAME } from "../../displayText.ts";
import { wholeGame } from "./test/recapGames.ts";
import { recapsOn } from "./test/recapTally.ts";
import type { Screening } from "./test/recapTally.ts";

const GAMES_MS = 120_000;
const EVENT = "e2-neu-002";
const NAME = firstDeckCardName(EVENT);

/** The event's own events: from its start to the first card of turn 4. */
function eventsOfTheEvent(frames: readonly Frame[]): GameEvent[] {
  const all = frames.flatMap((frame) => frame.events);
  const from = all.findIndex((event) => event.kind === "eraEventStarted");
  if (from < 0) return [];
  const end = all.findIndex((e, at) => at > from && (e.kind === "openingRevealed" || e.kind === "cardPlayed"));
  return all.slice(from, end < 0 ? all.length : end);
}

/** How much the rival placed in each country during the event, as the recap lists it: "Iraq +2". */
function rivalPlaced(frames: readonly Frame[], rival: Side): string[] {
  const names = mapNames(frames.at(-1)!.view.public);
  const sums = new Map<string, number>();
  for (const event of eventsOfTheEvent(frames))
    if (event.kind === "influencePlaced" && event.side === rival)
      sums.set(names.country(event.country), (sums.get(names.country(event.country)) ?? 0) + 1);
  return [...sums].map(([country, amount]) => `${country} +${amount}`).sort();
}

type Game = { human: Side; rival: Side; frames: Frame[] };
const games: Game[] = [];
beforeAll(async () => {
  for (const human of ["lio", "sae"] as const) {
    const rival: Side = human === "lio" ? "sae" : "lio";
    for (let n = 0; n < 20; n++) {
      const frames = await wholeGame(`september-${n}`, human);
      if (rivalPlaced(frames, rival).length === 0) continue;
      games.push({ human, rival, frames });
      break;
    }
  }
}, GAMES_MS);

describe("September 11 in the recap", () => {
  it.each<Screening>(["each", "watched", "skipped", "atOnce", "polled"])(
    "tells the event and the rival's placements once, under the event's name, when the frames come %s",
    (how) => {
      expect(games.map((game) => game.human)).toEqual(["lio", "sae"]);
      for (const { rival, frames } of games) {
        const lines = recapsOn(frames, how).flat();
        expect(lines.filter((line) => line === `${NAME} happens.`)).toHaveLength(1);
        const placing = lines.filter((line) => line.startsWith(`${NAME}, ${SIDE_NAME[rival]} placed: `));
        expect(placing).toHaveLength(1);
        expect(placing[0]!.split(" placed: ")[1]!.replace(/\.$/, "").split(", ").sort()).toEqual(
          rivalPlaced(frames, rival),
        );
        // Nothing of the event is told as a side's own play.
        expect(lines.filter((line) => line.includes(NAME) && !line.startsWith(NAME))).toEqual([]);
      }
    },
    GAMES_MS,
  );
});
