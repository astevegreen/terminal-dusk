// The recap of the rival's moves in a whole game on the six-region map, from the engine's own events: every draw behind an
// intervention or a realignment is told once, with its result (owner, 24 Dec 2026).
import type { GameEvent, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardName, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "../../transport/localMatch.ts";
import { createVsAiSession } from "../../vsAi/session.ts";
import { playOut } from "../../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../../vsAi/test/standInAi.ts";
import { eraText, mapNames } from "../../displayText.ts";
import { causeIn, causesOf, same } from "./moveCause.ts";
import { recapLines } from "./moveNotes.ts";
import { receive, start } from "./moveQueue.ts";
import type { MoveState } from "./moveQueue.ts";
import { moveSummary } from "./moveSummary.ts";
import type { MoveCause } from "./moveSummary.ts";

const WHOLE_GAMES_MS = 60_000;

/** Every frame `human`'s screen gets in one whole game against a scripted AI. */
async function wholeGame(gameSeed: string, human: Side = "lio"): Promise<Frame[]> {
  const standIn = standInAi();
  const session = createVsAiSession({
    human,
    gameSeed,
    aiSeed: 7,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
    ruleset: firstDeckRuleset,
    makeMatch: (seed, now) => createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), seed, now),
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

/** The recap once a frame has settled, whether the play going on is LIO's, and whether SAE spent points in the frame. */
type Settled = { seq: number; own: boolean; rivalSpent: boolean; lines: readonly string[] };

function settledRecaps(frames: readonly Frame[]): Settled[] {
  let state = start(frames[0]!);
  let lastPlayed: string | undefined;
  return frames.slice(1).map((frame) => {
    state = receive(state, frame, { pace: "live", walks: false, instant: true });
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

  /** What each placement and points came from, frame by frame: a placement answers the card that ran before
   *  its frame, and points are spent on the one running after it. */
  const truth = (frames: readonly Frame[]): Map<GameEvent, MoveCause | null> => {
    const from = new Map<GameEvent, MoveCause | null>();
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
      if (real === undefined || !("side" in event) || event.side !== rival || told?.kind === "unsure") return [];
      const named = events.slice(0, at).some((e) => e.kind === "triggerFired" && e.source === real?.card);
      const right = told === undefined ? real === null || named : same(real, told);
      return right ? [] : [`${event.kind}: ${told?.card}, not ${real?.card}`];
    });
  };
  const unsureIn = ({ move, shown }: MoveState, rival: Side): number => {
    const causes = causesOf(move, shown);
    const events = (move?.frames ?? []).flatMap((f) => f.events);
    return events.filter((e) => "side" in e && e.side === rival && causes.get(e)?.kind === "unsure").length;
  };

  it.each([1, 2, 3, 5, 100])(
    "never tells what one card did under another's name, with %i steps in a frame, wherever the screen opened",
    async (size) => {
      const wrong: string[] = [];
      let unsure = 0;
      const games = ["six-region-lio", "recap-2", "recap-3", "recap-4"].flatMap((seed) =>
        (["lio", "sae"] as const).map((human) => ({ seed, human })),
      );
      for (const { seed, human } of games) {
        const rival = human === "lio" ? "sae" : "lio";
        const frames = await wholeGame(seed, human);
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
      // Each step as its own frame, as offline: the card is always known.
      if (size === 1) expect(unsure).toBe(0);
    },
    WHOLE_GAMES_MS,
  );
});
