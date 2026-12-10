import type { Side } from "@terminal-dusk/engine";
import { firstDeckConfig, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { lineText } from "../eventPresentation.ts";
import { fixtureConfig, fixtureRuleset } from "../testMode/fixture.ts";
import { createLocalMatch } from "../transport/localMatch.ts";
import type { LocalMatch } from "../transport/localMatch.ts";
import { createVsAiSession, NO_ANSWER } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { flush, playOut, pressFirst } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";
import type { StandIn, StandInOptions } from "./test/standInAi.ts";

const GAME_SEED = "game-seed-never-shown-7f3a";
// A whole game took 1 s alone and 2.5 s beside the other packages: too near the 5-second default for a slower CI runner.
const WHOLE_GAMES_MS = 60_000;
let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

function start(human: Side, options: StandInOptions = {}, aiSeed = 11): { session: VsAiSession; standIn: StandIn } {
  const standIn = standInAi(options);
  const session = createVsAiSession({ human, gameSeed: GAME_SEED, aiSeed, clock, makeAi: standIn.makeAi });
  return { session, standIn };
}

describe("a whole game against the AI", () => {
  for (const human of ["lio", "sae"] as const) {
    it(`playing as ${human.toUpperCase()}, the human and the AI finish the fixture game`, async () => {
      const { session, standIn } = start(human);
      await playOut(session, standIn);
      const snapshot = session.getSnapshot();
      expect(snapshot.aiRefusal).toBeNull();
      expect(snapshot.frame?.view.public.status.kind).toBe("over");
      expect(snapshot.frame?.viewer).toBe(human);
      expect(standIn.answers.length).toBeGreaterThan(0);
    });
  }

  it("keeps the human's latest frames for the game screen, oldest first, the frame last", async () => {
    const { session, standIn } = start("lio");
    await playOut(session, standIn);
    const { recent, frame } = session.getSnapshot();
    expect(recent.at(-1)).toBe(frame);
    expect(recent.length).toBeGreaterThan(1);
    const seqs = recent.map((f) => f.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
  });
});

describe("the AI's difficulty (#508)", () => {
  it("is Medium when none is given: the AI is made at Medium and the snapshot says so", () => {
    const { session, standIn } = start("lio", { hold: true });
    expect(standIn.tiers).toEqual(["medium"]);
    expect(session.getSnapshot().tier).toBe("medium");
    session.stop();
  });
  for (const tier of ["easy", "medium", "hard"] as const) {
    it(`made at ${tier}, the AI gets that tier and the finished game's replay names it`, async () => {
      const standIn = standInAi();
      const session = createVsAiSession({
        human: "sae",
        gameSeed: GAME_SEED,
        aiSeed: 3,
        clock,
        makeAi: standIn.makeAi,
        tier,
      });
      expect(standIn.tiers).toEqual([tier]);
      expect(session.getSnapshot().tier).toBe(tier);
      await playOut(session, standIn);
      expect(session.replay()?.aiTier).toBe(tier);
    });
  }
});

describe("the log", () => {
  it(
    "names cards by the game's card names and sides as LIO and SAE",
    async () => {
      // The first deck, because the fixture game deals full hands and so draws no card.
      const standIn = standInAi();
      const session = createVsAiSession({
        human: "lio",
        gameSeed: GAME_SEED,
        aiSeed: 11,
        clock,
        makeAi: standIn.makeAi,
        ruleset: firstDeckRuleset,
        makeMatch: (seed, now) => createLocalMatch(firstDeckRuleset, firstDeckConfig(), seed, now),
        label: (id) => `Named ${id}`,
      });
      await playOut(session, standIn);
      const log = session.getSnapshot().log.map(lineText).join("\n");
      expect(log).toMatch(/^LIO drew Named e1-[a-z]+-\d+\.$/m);
      expect(log).toMatch(/^SAE /m);
      expect(log).not.toMatch(/^(lio|sae) /m);
    },
    WHOLE_GAMES_MS,
  );
});

describe("the AI's answers depend only on the seeds and the human's answers", () => {
  it("two games with the same seeds give the same log, even when the human picks first", async () => {
    const quick = start("lio");
    await playOut(quick.session, quick.standIn);

    const slow = start("lio", { hold: true });
    // The human answers the opening pick while the AI's reply is still held.
    await playOut(slow.session, slow.standIn, async () => {
      expect(slow.standIn.asked).toHaveLength(1);
      await pressFirst(slow.session);
    });

    expect(slow.session.getSnapshot().frame?.view.public.status.kind).toBe("over");
    expect(slow.session.getSnapshot().log).toEqual(quick.session.getSnapshot().log);
    expect(slow.standIn.answers).toEqual(quick.standIn.answers);
  });

  it("asks the AI exactly once per decision", async () => {
    const { session, standIn } = start("sae", { hold: true });
    await playOut(session, standIn, () => pressFirst(session));
    expect(standIn.asked.length).toBeGreaterThan(1);
    expect(standIn.asked).not.toContain("none");
    expect(new Set(standIn.asked).size).toBe(standIn.asked.length);
  });
});

describe("the opening picks", () => {
  it("the AI picks without waiting, and the human's frame never holds the AI's pick before the reveal", async () => {
    const { session, standIn } = start("lio");
    await flush();
    const pick = standIn.answers[0];
    expect(pick?.kind).toBe("chooseCard");
    const card = pick?.kind === "chooseCard" ? pick.card : "";
    // The AI has answered; the human has not, so nothing is revealed yet.
    const frame = session.getSnapshot().frame;
    expect(frame?.decision?.kind).toBe("chooseCard");
    expect(JSON.stringify(frame)).not.toMatch(new RegExp(`"${card}"`));
  });
});

describe("an AI answer that comes too late", () => {
  it("is dropped and not submitted when its decision is no longer waiting", async () => {
    const standIn = standInAi({ hold: true });
    let match: LocalMatch | null = null;
    const aiSubmits: string[] = [];
    const session = createVsAiSession({
      human: "lio",
      gameSeed: GAME_SEED,
      aiSeed: 11,
      clock,
      makeAi: standIn.makeAi,
      makeMatch: (seed, matchClock) => {
        const made = createLocalMatch(fixtureRuleset, fixtureConfig, seed, matchClock);
        if (!made.ok) return made;
        const real = made.value;
        match = real;
        const transportFor: LocalMatch["transportFor"] = (viewer) => {
          const transport = real.transportFor(viewer);
          if (viewer !== "sae") return transport;
          return {
            ...transport,
            submit: (s) => {
              aiSubmits.push(s.decisionId);
              return transport.submit(s);
            },
          };
        };
        return { ok: true, value: { ...real, transportFor } };
      },
    });
    expect(standIn.asked).toHaveLength(1);
    // While the AI thinks, the human resigns, so the AI's decision is no longer waiting.
    await (match as LocalMatch | null)?.transportFor("lio").resign();
    expect(session.getSnapshot().frame?.view.public.status.kind).toBe("over");
    standIn.release();
    await flush();
    expect(aiSubmits).toEqual([]);
    expect(session.getSnapshot().aiRefusal).toBeNull();
  });
});

describe("a refused AI answer", () => {
  it("sets aiRefusal, stops the AI, is not asked again, and leaves the human's refusal alone", async () => {
    const { session, standIn } = start("lio", { override: () => ({ kind: "yesNo", yes: true }) });
    await flush();
    const snapshot = session.getSnapshot();
    expect(snapshot.aiRefusal).not.toBeNull();
    expect(snapshot.refusal).toBeNull();
    expect(standIn.stops).toBe(1);
    await pressFirst(session);
    await flush();
    expect(standIn.asked).toHaveLength(1);
    expect(session.getSnapshot().refusal).toBeNull();
  });
});

describe("an AI that fails instead of answering", () => {
  const failures: [string, () => Promise<never>][] = [
    ["rejects", () => Promise.reject(new Error("the AI crashed"))],
    [
      "throws before giving a promise",
      () => {
        throw new Error("the AI crashed at once");
      },
    ],
  ];
  it.each(failures)(
    "that %s sets aiRefusal and stops the AI, so the game does not wait on it for ever",
    async (_, answer) => {
      let stops = 0;
      const session = createVsAiSession({
        human: "lio",
        gameSeed: GAME_SEED,
        aiSeed: 11,
        clock,
        makeAi: () => ({
          answer,
          stop: () => {
            stops++;
          },
        }),
      });
      await flush();
      expect(session.getSnapshot().aiRefusal).toBe(NO_ANSWER);
      expect(stops).toBe(1);
    },
  );
});

describe("a refused human answer", () => {
  it("shows its code, and the next answer clears it before that answer is checked", async () => {
    const { session } = start("lio", { hold: true });
    await session.answer({ kind: "yesNo", yes: true });
    expect(session.getSnapshot().refusal).not.toBeNull();
    const seen: (string | null)[] = [];
    session.subscribe(() => seen.push(session.getSnapshot().refusal));
    await session.answer({ kind: "yesNo", yes: true });
    expect(seen[0]).toBeNull();
    expect(session.getSnapshot().refusal).not.toBeNull();
  });
});

describe("the game seed", () => {
  it("is in no snapshot field or log line", async () => {
    const { session, standIn } = start("sae");
    const seen: string[] = [];
    session.subscribe(() => seen.push(JSON.stringify(session.getSnapshot())));
    await playOut(session, standIn);
    expect(seen.length).toBeGreaterThan(0);
    for (const text of seen) expect(text).not.toContain(GAME_SEED);
  });
});

describe("stopping the session", () => {
  it("stops the AI and asks it nothing more", async () => {
    const { session, standIn } = start("lio", { hold: true });
    session.stop();
    expect(standIn.stops).toBe(1);
    standIn.release();
    await flush();
    await pressFirst(session).catch(() => undefined);
    expect(standIn.asked).toHaveLength(1);
  });
});
