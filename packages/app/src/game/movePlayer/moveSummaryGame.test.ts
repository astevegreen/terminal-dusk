// The recap of the rival's moves in a whole game on the six-region map, from the engine's own events: every draw behind an
// intervention or a realignment is told once, with its result (owner, 24 Dec 2026).
// Known games, played on the frozen deck (host/src/test/frozenDeck.ts), so a card change does not move them (#1106).
// Imported first: it puts that deck in place before anything reads one.
import "@terminal-dusk/host/test/frozen-deck";
import type { GameEvent, Ruleset, Side, Step } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { eraText, mapNames } from "../../displayText.ts";
import { madeByCard } from "./moveActor.ts";
import { recapLines } from "./moveNotes.ts";
import { playing, receive, skip, start } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import { misattributed, wholeGame } from "./test/recapGames.ts";

const WHOLE_GAMES_MS = 60_000;

/** The first deck with fixed changes of influence and moves of the score made up for it: a card's whole event, or before
 *  or after what it says. */
const changing: Ruleset = {
  ...firstDeckRuleset,
  cards: firstDeckRuleset.cards.map((card, i) => {
    const country = ["poland", "ukraine", "iran", "germany"][i % 4]!;
    const change: Step = { op: i % 2 === 0 ? "addInfluence" : "removeInfluence", side: "sae", country, amount: 1 };
    const add: Step = { op: "addInfluence", side: "lio", country, amount: 1 };
    const score: Step = { op: "moveScore", towards: i % 2 === 0 ? "lio" : "sae", by: 1 };
    const shapes = [
      [change, add],
      [score, ...card.effect],
      [...card.effect, add],
      [change, ...card.effect, add],
    ];
    // A card that leaves a marker others test keeps it.
    const kept = i % 5 === 0 && JSON.stringify(card.effect).includes('"marker"');
    return { ...card, effect: (kept ? undefined : shapes[i % 5]) ?? card.effect };
  }),
};

/** The first deck with a made-up event that Era 2 starts with: LIO gains 1 in Iran, then each side of `order` places 3
 *  points there or in Poland. */
const withEvent = (order: readonly Side[]): Ruleset => {
  const place = (side: Side): Step => {
    return { op: "spendPoints", side, amount: 3, in: { countries: ["iran", "poland"] }, placeOnly: true };
  };
  const gain: Step = { op: "addInfluence", side: "lio", country: "iran", amount: 1 };
  return { ...firstDeckRuleset, eraEvents: [{ id: "ev", era: "era-2", effect: [gain, ...order.map(place)] }] };
};
const eventConfig = () => {
  const config = sixRegionMapConfig();
  const eras = config.setup.eras!.map((entry) => (entry.era === "era-2" ? { ...entry, eraEvent: "ev" } : entry));
  return { ...config, setup: { ...config.setup, eras } };
};

/** The recap once a frame has settled, whether the play going on is LIO's, and whether SAE spent points in the frame. */
type Settled = { seq: number; own: boolean; rivalSpent: boolean; lines: readonly string[] };

function settledRecaps(frames: readonly Frame[]): Settled[] {
  let state = start(frames[0]!);
  let lastPlayed: string | undefined;
  const options = { pace: "live", walks: false, instant: true } as const;
  return frames.slice(1).map((frame) => {
    state = receive(state, frame, options);
    // A hand shown to the viewer waits for them to go on, at any speed (#886).
    while (playing(state)) state = skip(state, options);
    const { inPlayBy, playsMade } = frame.view.public;
    lastPlayed = frame.events.findLast((e) => e.kind === "cardPlayed")?.side ?? lastPlayed;
    return {
      seq: frame.seq,
      own: (playsMade === 0 ? inPlayBy[0] : lastPlayed) === "lio",
      rivalSpent: frame.events.some((e) => e.kind === "pointsSpent" && e.side === "sae"),
      lines: recapLines(state, firstDeckCardName) ?? [],
    };
  });
}

describe("the recap in a whole game", () => {
  it(
    "never repeats a draw that an action's own line tells",
    async () => {
      const frames = await wholeGame("six-region-lio");
      let told = 0;
      for (const { events, view, seq } of frames) {
        const draws = events.filter((e) => e.kind === "contingencyDrawn").length;
        const results = events.filter((e) => e.kind === "intervened" || e.kind === "realigned");
        const theirs = results.every((e) => e.side === "sae");
        const settled = results.reduce((sum, e) => sum + (e.kind === "realigned" ? 2 : 1), 0);
        if (settled === 0 || !theirs || draws !== settled) continue;
        const names = { ...mapNames(view.public), card: firstDeckCardName, era: eraText };
        const lines = moveSummary(events, "lio", names) ?? [];
        expect(
          lines.filter((l) => l.includes("contingency was drawn")),
          `step ${seq}`,
        ).toEqual([]);
        expect(
          lines.filter((l) => /^(Intervened|Realigned) /.test(l)),
          `step ${seq}`,
        ).toHaveLength(results.length);
        told++;
      }
      expect(told).toBeGreaterThan(0);
    },
    WHOLE_GAMES_MS,
  );

  it(
    "never tells the rival's side of a card the player played as the rival's move, with every frame settled",
    async () => {
      const settled: Settled[] = [];
      for (const seed of ["six-region-lio", "recap-2", "recap-3"])
        settled.push(...settledRecaps(await wholeGame(seed)));
      // In the rival's own play of a card "SAE played for 3 points" is true; in these it would be about the player's.
      const others = settled.filter(({ own, lines }) => own || lines.some((l) => /^SAE played (?!for )/.test(l)));
      expect(others.filter(({ lines }) => lines.some((l) => /^SAE played for /.test(l)))).toEqual([]);
      expect(settled.filter(({ own, rivalSpent }) => own && rivalSpent).length).toBeGreaterThan(0);
      // Told by the card's name when the rival's own move follows it.
      expect(settled.flatMap(({ lines }) => lines).filter((l) => /('s|s') event[:.]/.test(l)).length).toBeGreaterThan(
        0,
      );
    },
    WHOLE_GAMES_MS,
  );

  it.each<[Side, Side]>([
    ["lio", "lio"],
    ["lio", "sae"],
    ["sae", "lio"],
    ["sae", "sae"],
  ])(
    "tells the event an era starts with, and what the rival placed in it, to a human %s when %s places first",
    async (human, first) => {
      const rival = human === "lio" ? "SAE" : "LIO";
      const ruleset = withEvent(first === "lio" ? ["lio", "sae"] : ["sae", "lio"]);
      const frames = await wholeGame("ev-5", human, ruleset, eventConfig());
      const has = (kind: GameEvent["kind"]) => (frame: Frame) => frame.events.some((e) => e.kind === kind);
      const from = frames.findIndex(has("eraEventStarted"));
      const to = frames.findIndex((frame, at) => at > from && has("openingRevealed")(frame));
      const settled = settledRecaps(frames);
      const itself = ["ev happens.", "LIO gained 1 influence in Iran."];
      expect(settled[from - 1]!.lines).toEqual(expect.arrayContaining(itself));
      const lines = settled.slice(from - 1, to - 1).flatMap((recap) => recap.lines);
      const placed = lines.filter((line) => line.startsWith(`ev, ${rival} placed: `));
      expect(placed.length).toBeGreaterThan(0);
      expect(lines.filter((line) => line.startsWith(`${rival} played for `))).toEqual([]);
    },
    WHOLE_GAMES_MS,
  );

  it.each(
    [1, 2, 3, 5, 100].flatMap((size) => [
      { size, deck: "the first deck", ruleset: firstDeckRuleset },
      // Three sizes for time; 2 and 5 passed when this was written (#1106).
      ...(size === 2 || size === 5
        ? []
        : [{ size, deck: "cards that change influence and the score", ruleset: changing }]),
    ]),
  )(
    "never tells what one card did under another's name, with $size steps in a frame, wherever the screen opened: $deck",
    async ({ size, ruleset }) => {
      const wrong: string[] = [];
      let unsure = 0;
      const made: GameEvent["kind"][] = [];
      const games = ["six-region-lio", "recap-2", "recap-3", "recap-4"].flatMap((seed) =>
        (["lio", "sae"] as const).map((human) => ({ seed, human })),
      );
      for (const { seed, human } of games) {
        const rival = human === "lio" ? "sae" : "lio";
        const frames = await wholeGame(seed, human, ruleset);
        made.push(...frames.flatMap((f) => f.events.filter(madeByCard).map((event) => event.kind)));
        const told = misattributed(`${seed} ${human}`, frames, rival, size);
        wrong.push(...told.wrong);
        unsure += told.unsure;
      }
      expect([...new Set(wrong)]).toEqual([]);
      // The first deck has fixed changes of its own since the new Era 1 influence cards (#1106).
      const kinds = ruleset === changing ? ["influenceChanged", "scoreChanged"] : ["influenceChanged"];
      expect([...new Set(made)].toSorted((a, b) => a.localeCompare(b))).toEqual(kinds);
      // Each step as its own frame, as offline: the card is always known.
      if (size === 1) expect(unsure).toBe(0);
    },
    WHOLE_GAMES_MS,
  );
});
