// The game seed's value, followed past the AI session (Tier 4 hidden information): the screen's options hand it to the
// session, the session to the game's makeMatch, and makeMatch to the local match and the host. From there it may
// reach only the host's secret and, once the game is over, the match's own replay archive, which only the session
// reads (#1046). Every frame on every transport, every answer's result, the AI's views, the session's snapshots, the
// moves it saves, the replay it gives the viewer and the console never hold the seed.
import type { Seed, Side } from "@terminal-dusk/engine";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appGames } from "../appGames.ts";
import { fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { memoryStore } from "../platform/storage.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch } from "../transport/localMatch.ts";
import type { MakeAi } from "./aiOpponent.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiOptions } from "./session.ts";
import { readSavedGame } from "./test/readSavedGame.ts";
import { vsAiOptions } from "./sessionOptions.ts";
import { flush, playOut, pressFirst } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";

const SEED: Seed = "seed-path-never-shown-4b1e";
// A whole first-deck game beside the other packages can pass the 5-second default on a slower CI runner.
const WHOLE_GAME_MS = 60_000;
let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

type MakeMatch = NonNullable<VsAiOptions["makeMatch"]>;

/** What the test saw leave the match and the session, as JSON texts, and the seeds the match was made with. */
type Watch = { seeds: Seed[]; seen: string[] };

/**
 * `make` with every way out of the match watched: each transport's frames and answer results, a spectator's frames,
 * the legal answers and the moves the session reads, and the seed the match was made with.
 */
function watched(make: MakeMatch): { makeMatch: MakeMatch; watch: Watch } {
  const watch: Watch = { seeds: [], seen: [] };
  const see = (what: string, value: unknown): void => {
    watch.seen.push(`${what}: ${JSON.stringify(value)}`);
  };
  const makeMatch: MakeMatch = (seed, matchClock) => {
    watch.seeds.push(seed);
    const made = make(seed, matchClock);
    if (!made.ok) return made;
    const inner = made.value;
    inner.transportFor("spectator").subscribe((frame) => see("spectator frame", frame));
    const match: LocalMatch = {
      ...inner,
      transportFor(viewer) {
        const transport = inner.transportFor(viewer);
        return {
          subscribe: (onFrame) =>
            transport.subscribe((frame) => {
              see(`${viewer} frame`, frame);
              onFrame(frame);
            }),
          submit: async (submission) => {
            const result = await transport.submit(submission);
            see(`${viewer} answer result`, result);
            return result;
          },
          resign: async () => {
            const result = await transport.resign();
            see(`${viewer} resign result`, result);
            return result;
          },
        };
      },
      legalAnswers(side: Side) {
        const answers = inner.legalAnswers(side);
        see("legal answers", answers);
        return answers;
      },
      moves() {
        const moves = inner.moves();
        see("moves", moves);
        return moves;
      },
    };
    return { ok: true, value: match };
  };
  return { makeMatch, watch };
}

/** A stand-in AI whose making and every view it is asked about are seen too. */
function watchedAi(watch: Watch): ReturnType<typeof standInAi> {
  const standIn = standInAi();
  const makeAi: MakeAi = (ruleset, side, seed, tier) => {
    watch.seen.push(`AI made: ${JSON.stringify({ ruleset: ruleset.id, side, seed, tier })}`);
    const ai = standIn.makeAi(ruleset, side, seed, tier);
    return {
      answer(view) {
        watch.seen.push(`AI view: ${JSON.stringify(view)}`);
        return ai.answer(view);
      },
      stop: () => ai.stop(),
    };
  };
  return { ...standIn, makeAi };
}

const consoleCalls: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  consoleCalls.length = 0;
});
const watchConsole = (): void => {
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args.map((a) => (a instanceof Error ? a.stack : JSON.stringify(a))).join(" "));
    });
  }
};

/** Plays the whole game the options make and returns every text that left the match or the session. */
async function playWatched(options: VsAiOptions, watch: Watch, standIn: ReturnType<typeof standInAi>) {
  const session = createVsAiSession(options);
  const snapshots: string[] = [];
  session.subscribe(() => snapshots.push(JSON.stringify(session.getSnapshot())));
  await playOut(session, standIn);
  const final = session.getSnapshot();
  expect(final.refusal).toBeNull();
  expect(final.aiRefusal).toBeNull();
  expect(final.frame?.view.public.status.kind).toBe("over");
  expect(final.replayReady).toBe(true);
  return [...watch.seen, ...snapshots, `replay: ${JSON.stringify(session.replay())}`, ...consoleCalls];
}

describe("the game seed's value past the AI session", () => {
  for (const human of ["lio", "sae"] as const) {
    it(`as ${human.toUpperCase()} on the fixture: the match gets the seed, and no frame, result, view, snapshot, save or replay holds it`, async () => {
      watchConsole();
      const { makeMatch, watch } = watched((seed, now) => createLocalMatch(fixtureRuleset, fixtureConfig, seed, now));
      const standIn = watchedAi(watch);
      const saves: string[] = [];
      const texts = await playWatched(
        {
          human,
          gameSeed: SEED,
          aiSeed: 7,
          clock,
          makeAi: standIn.makeAi,
          makeMatch,
          onSave: (moves) => saves.push(JSON.stringify(moves)),
        },
        watch,
        standIn,
      );
      // The value itself reached the match, so the checks below follow the real seed, not a stand-in.
      expect(watch.seeds).toEqual([SEED]);
      expect(saves.length).toBeGreaterThan(0);
      expect(texts.length).toBeGreaterThan(10);
      for (const text of [...texts, ...saves]) expect(text).not.toContain(SEED);
    });
  }

  it(
    "from the screen's options on a shipped game: the seed it draws reaches the match and nothing the player sees",
    async () => {
      watchConsole();
      const { makeMatch, watch } = watched(appGames.freeGame.makeMatch);
      const standIn = watchedAi(watch);
      const options = vsAiOptions("lio", {
        clock,
        newSeed: () => SEED,
        newAiSeed: () => 3,
        makeAi: standIn.makeAi,
        game: { ...appGames.freeGame, makeMatch },
      });
      const texts = await playWatched(options, watch, standIn);
      expect(watch.seeds).toEqual([SEED]);
      for (const text of texts) expect(text).not.toContain(SEED);
    },
    WHOLE_GAME_MS,
  );

  it("the match's own replay archive holds the seed only once the game is over, and the session's replay never", async () => {
    const { makeMatch, watch } = watched((seed, now) => createLocalMatch(fixtureRuleset, fixtureConfig, seed, now));
    const standIn = watchedAi(watch);
    let match: LocalMatch | null = null;
    const session = createVsAiSession({
      human: "sae",
      gameSeed: SEED,
      aiSeed: 7,
      clock,
      makeAi: standIn.makeAi,
      makeMatch: (seed, now) => {
        const made = makeMatch(seed, now);
        if (made.ok) match = made.value;
        return made;
      },
    });
    const archives: (string | null)[] = [];
    session.subscribe(() => {
      if (session.getSnapshot().frame?.view.public.status.kind === "active") {
        archives.push(JSON.stringify(match!.archive()));
      }
    });
    await playOut(session, standIn);
    expect(archives.length).toBeGreaterThan(0);
    for (const archive of archives) expect(archive).toBe("null");
    expect(JSON.stringify(match!.archive())).toContain(SEED);
    expect(JSON.stringify(session.replay())).not.toContain(SEED);
  });

  it(
    "a game resumed with Continue game (#1009): the saved moves are replayed without the seed reaching a frame, view, snapshot, save or replay",
    async () => {
      watchConsole();
      const game = appGames.freeMapGame;
      const store = memoryStore();
      const inputs = { clock, newSeed: () => SEED, newAiSeed: () => 3, store };
      // The first sitting: a few plays, then the player goes Home; the device keeps the moves (never the seed's value in them).
      const first = watched(game.makeMatch);
      const firstAi = watchedAi(first.watch);
      const earlier = createVsAiSession(
        vsAiOptions("lio", { ...inputs, makeAi: firstAi.makeAi, game: { ...game, makeMatch: first.makeMatch } }),
      );
      for (let step = 0; step < 12; step++) {
        await flush();
        if (earlier.getSnapshot().frame?.decision) await pressFirst(earlier);
        else if (firstAi.release() === 0) break;
      }
      await flush();
      const saved = await readSavedGame(store);
      earlier.stop();
      expect(saved?.moves.length).toBeGreaterThan(0);
      expect(saved?.gameSeed).toBe(SEED);
      expect(first.watch.seeds).toEqual([SEED]);
      expect(JSON.stringify(saved?.moves)).not.toContain(SEED);

      // The second sitting: Continue game hands the saved moves, and the seed with them, to a new session.
      const second = watched(game.makeMatch);
      const secondAi = watchedAi(second.watch);
      const options = vsAiOptions(
        "lio",
        {
          ...inputs,
          newSeed: () => "another-seed-never-used",
          makeAi: secondAi.makeAi,
          game: { ...game, makeMatch: second.makeMatch },
        },
        { ...saved!, slot: 0 },
      );
      const resaves: string[] = [];
      const texts = await playWatched(
        { ...options, onSave: (moves) => void resaves.push(JSON.stringify(moves)) },
        second.watch,
        secondAi,
      );
      expect(second.watch.seeds).toEqual([SEED]);
      expect(resaves.length).toBeGreaterThan(0);
      for (const text of [...texts, ...resaves]) expect(text).not.toContain(SEED);
    },
    WHOLE_GAME_MS,
  );
});
