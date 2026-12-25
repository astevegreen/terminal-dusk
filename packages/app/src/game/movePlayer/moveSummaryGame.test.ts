// The recap of the rival's moves in a whole game on the six-region map, from the engine's own events: every draw behind an
// intervention or a realignment is told once, with its result (owner, 24 Dec 2026).
// Known games, played on the frozen deck (host/src/test/frozenDeck.ts), so a card change does not move them (#1106).
// Imported first: it puts that deck in place before anything reads one.
import "@terminal-dusk/host/test/frozen-deck";
import type { GameEvent, Ruleset, Side, Step } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "../../transport/localMatch.ts";
import { createVsAiSession } from "../../vsAi/session.ts";
import { playOut } from "../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../vsAi/test/standInAi.ts";
import { eraText, mapNames } from "../../displayText.ts";
import { actedBy, madeByCard } from "./moveActor.ts";
import { causeIn, causesOf, same } from "./moveCause.ts";
import { recapLines } from "./moveNotes.ts";
import { playing, receive, skip, start } from "./moveQueue.ts";
import type { MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { MoveCause } from "./moveSummary.ts";

const WHOLE_GAMES_MS = 60_000;

/** Every frame `human`'s screen gets in one whole game against a scripted AI. */
async function wholeGame(
  gameSeed: string,
  human: Side = "lio",
  ruleset = firstDeckRuleset,
  config = sixRegionMapConfig(),
): Promise<Frame[]> {
  const standIn = standInAi();
  const session = createVsAiSession({
    human,
    gameSeed,
    aiSeed: 7,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
    ruleset,
    makeMatch: (seed, now) => createLocalMatch(ruleset, config, seed, now),
    label: firstDeckCardName,
  });
  const frames: Frame[] = [];
  session.subscribe(() => {
    const frame = session.getSnapshot().frame;
    if (frame && frames.at(-1)?.seq !== frame.seq) frames.push(frame);
  });
  await playOut(session, standIn);
  return frames;
}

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

  /** What each change of influence, or a card's move of the score, came from: the last thing told before it is a lead card, a reaction, or the card
   *  played, whose own event names it. */
  const truthOfChanges = (events: readonly GameEvent[]): [GameEvent, MoveCause | null][] => {
    let acting: "lead" | "reaction" = "lead";
    let playing: string | null = null;
    return events.flatMap((event): [GameEvent, MoveCause | null][] => {
      if (event.kind === "openingRevealed") acting = "lead";
      if (event.kind === "triggerFired") acting = "reaction";
      if (event.kind === "cardPlayed") playing = event.card;
      if (event.kind === "openingRevealed" || event.kind === "triggerFired") playing = null;
      if (!madeByCard(event)) return [];
      return [[event, event.source === playing ? null : { kind: acting, card: event.source }]];
    });
  };
  /** What each placement and points came from, frame by frame: a placement answers the card that ran before
   *  its frame, and points are spent on the one running after it. */
  const truth = (frames: readonly Frame[]): Map<GameEvent, MoveCause | null> => {
    const from = new Map(truthOfChanges(frames.flatMap((frame) => frame.events)));
    for (const [at, frame] of frames.entries())
      for (const event of frame.events) {
        if (event.kind === "influencePlaced" && at > 0) from.set(event, causeIn(frames[at - 1]!));
        if (event.kind === "pointsSpent") from.set(event, causeIn(frame));
      }
    return from;
  };
  /** `frames` as an online game's polls bring them: `size` steps in one frame, ending at each decision of the player's. */
  const polled = (frames: readonly Frame[], size: number): Frame[] => {
    const polls: Frame[] = [];
    let events: GameEvent[] = [];
    let steps = 0;
    for (const frame of frames) {
      events = [...events, ...frame.events];
      if (++steps < size && frame.decision === null) continue;
      polls.push({ ...frame, events });
      [events, steps] = [[], 0];
    }
    return polls;
  };

  /** What is wrong with the causes given for the rival's part of a move: another card's name, or none where a card that
   *  no event of the move names did it. */
  const wrongIn = (state: MoveState, from: ReturnType<typeof truth>, rival: Side): string[] => {
    const causes = causesOf(state.move, state.shown);
    const events = [state.move?.before ?? state.shown, ...(state.move?.frames ?? [])].flatMap((f) => f.events);
    return events.flatMap((event, at) => {
      const real = from.get(event);
      const told = causes.get(event);
      if (real === undefined || actedBy(event) !== rival || told?.kind === "unsure") return [];
      const named = events.slice(0, at).some((e) => e.kind === "triggerFired" && e.source === real?.card);
      const right = told === undefined ? real === null || named : same(real, told);
      return right ? [] : [`${event.kind}: ${told?.card}, not ${real?.card}`];
    });
  };
  const unsureIn = ({ move, shown }: MoveState, rival: Side): number => {
    const causes = causesOf(move, shown);
    const events = (move?.frames ?? []).flatMap((f) => f.events);
    return events.filter((e) => actedBy(e) === rival && causes.get(e)?.kind === "unsure").length;
  };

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
        const from = truth(frames);
        const polls = polled(frames, size);
        const opts = { pace: "live", walks: false, instant: true } as const;
        let state = start(polls[0]!);
        for (const [at, poll] of polls.entries()) {
          const opened = start(poll);
          const next = polls[at + 1];
          const seen = next === undefined ? [opened] : [opened, receive(opened, next, opts)];
          if (at > 0) {
            state = receive(state, poll, opts);
            seen.push(state);
            unsure += unsureIn(state, rival);
          }
          wrong.push(...seen.flatMap((s) => wrongIn(s, from, rival).map((l) => `${seed} ${human} ${poll.seq} ${l}`)));
        }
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
