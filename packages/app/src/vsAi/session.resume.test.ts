// Saving an unfinished game against the AI as its moves, and resuming it (Continue game,
// docs/design/screen-layout.md "Home menu screens"): the resumed game is the same game, where it stood.
import { createEasyPlayer } from "@terminal-dusk/ai";
import type { AnswerValue, PlayerView, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { fixtureRuleset } from "../testMode/fixture.ts";
import type { LocalMove } from "../transport/localMatch.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { flush, pressFirst } from "./test/scriptedHuman.ts";
import { standInAi } from "./test/standInAi.ts";

const GAME_SEED = "game-seed-never-shown-7f3a";
let tick = 0;
const clock = (): number => 1_700_000_000_000 + tick++;

/** An AI whose answer depends only on the view, so two sessions in the same position answer alike. */
const viewOnly =
  (side: Side) =>
  (view: PlayerView): AnswerValue | null =>
    createEasyPlayer(fixtureRuleset, side, 5)(view);

type Saves = (readonly LocalMove[] | null)[];

function start(resume?: readonly LocalMove[]): { session: VsAiSession; saves: Saves; asked: string[] } {
  const saves: Saves = [];
  const standIn = standInAi({ override: viewOnly("sae") });
  const session = createVsAiSession({
    human: "lio",
    gameSeed: GAME_SEED,
    aiSeed: 11,
    clock,
    makeAi: standIn.makeAi,
    onSave: (moves) => saves.push(moves),
    ...(resume ? { resume } : {}),
  });
  return { session, saves, asked: standIn.asked };
}

/** Lets the AI answer and the human press the first accepted button, `presses` times or until the game is over. */
async function play(session: VsAiSession, presses: number): Promise<void> {
  for (let n = 0; n < presses;) {
    await flush();
    const frame = session.getSnapshot().frame;
    if (frame?.view.public.status.kind !== "active") return;
    if (frame.decision) {
      await pressFirst(session);
      n++;
    }
  }
  await flush();
}

const lastSave = (saves: Saves): readonly LocalMove[] | null | undefined => saves.at(-1);

describe("saving the game as it is played", () => {
  it("saves the accepted moves after each one, the newest list last", async () => {
    const { session, saves } = start();
    await play(session, 3);
    const moves = lastSave(saves);
    expect(Array.isArray(moves)).toBe(true);
    expect(moves!.length).toBeGreaterThanOrEqual(3);
    expect(moves!.filter((m) => m.side === "lio")).toHaveLength(3);
    session.stop();
  });

  it("saves no seed: the saved moves never hold the game seed", async () => {
    const { session, saves } = start();
    await play(session, 3);
    expect(JSON.stringify(saves)).not.toContain(GAME_SEED);
    session.stop();
  });

  it("keeps the finished game until its result has been shown, then clears it", async () => {
    const { session, saves } = start();
    await play(session, 500);
    expect(session.getSnapshot().frame?.view.public.status.kind).toBe("over");
    expect(lastSave(saves)?.length).toBeGreaterThan(0);
    session.resultShown();
    expect(lastSave(saves)).toBeNull();
    const calls = saves.length;
    session.resultShown();
    expect(saves).toHaveLength(calls);
    session.stop();
  });

  it("opens a finished game again on its result, and keeps it until that is shown (playtest, 27 Dec 2026)", async () => {
    const first = start();
    await play(first.session, 500);
    const again = start(lastSave(first.saves)!);
    await flush();
    const { frame, replayReady } = again.session.getSnapshot();
    expect(frame?.view.public.status).toEqual(first.session.getSnapshot().frame?.view.public.status);
    expect(replayReady).toBe(true);
    expect(again.saves).not.toContain(null);
    again.session.resultShown();
    expect(lastSave(again.saves)).toBeNull();
  });

  it("does not clear the save of a game still being played", async () => {
    const { session, saves } = start();
    await play(session, 2);
    session.resultShown();
    expect(saves).not.toContain(null);
    session.stop();
  });
});

describe("resuming a saved game", () => {
  it("opens where it stood: the same frame, log, hands seen and era as the game it was saved from", async () => {
    const first = start();
    await play(first.session, 4);
    const moves = lastSave(first.saves);
    if (!moves) throw new Error("nothing saved");
    const again = start(moves);
    await flush();
    const was = first.session.getSnapshot();
    const now = again.session.getSnapshot();
    expect(now.frame?.seq).toBe(was.frame?.seq);
    expect(now.frame?.view).toEqual(was.frame?.view);
    expect(now.frame?.decision).toEqual(was.frame?.decision);
    expect(now.frame?.events).toEqual(was.frame?.events);
    expect(now.log).toEqual(was.log);
    expect(now.seenHands).toEqual(was.seenHands);
    expect(now.era).toBe(was.era);
    expect(now.refusal).toBeNull();
    first.session.stop();
    again.session.stop();
  });

  it("does not play the old moves again on screen: the latest frames are the current one alone", async () => {
    const first = start();
    await play(first.session, 3);
    const again = start(lastSave(first.saves)!);
    const { recent, frame } = again.session.getSnapshot();
    expect(recent).toEqual([frame]);
    first.session.stop();
    again.session.stop();
  });

  // With an AI that answers from the view alone. The real AI resumes fresh from the saved AI seed, so its later picks
  // may differ from an uninterrupted game's; the position resumed into, and the host's own randomness, are the same.
  it("plays on as the uninterrupted game does, to the same end, with an AI that answers from the view", async () => {
    const first = start();
    await play(first.session, 3);
    const again = start(lastSave(first.saves)!);
    await play(first.session, 500);
    await play(again.session, 500);
    const was = first.session.getSnapshot();
    const now = again.session.getSnapshot();
    expect(now.frame?.view.public.status).toEqual(was.frame?.view.public.status);
    expect(now.frame?.view).toEqual(was.frame?.view);
    expect(now.log).toEqual(was.log);
    expect(again.session.replay()).not.toBeNull();
  });

  it("asks the AI no old decision again, only the one waiting now", async () => {
    const first = start();
    await play(first.session, 3);
    const again = start(lastSave(first.saves)!);
    await flush();
    expect(again.asked.length).toBeLessThanOrEqual(1);
    first.session.stop();
    again.session.stop();
  });

  it("saves the same moves again once resumed, and nothing while replaying them", async () => {
    const first = start();
    await play(first.session, 3);
    const moves = lastSave(first.saves)!;
    const again = start(moves);
    expect(again.saves[0]).toEqual(moves);
    first.session.stop();
    again.session.stop();
  });

  it("a save the rules refuse opens no game: the refusal shows, and the save stays until the player removes it", async () => {
    const bad: LocalMove[] = [{ side: "lio", decisionId: "nope", expectedSeq: 0, value: { kind: "yesNo", yes: true } }];
    const { session, saves, asked } = start(bad);
    await flush();
    const snapshot = session.getSnapshot();
    expect(snapshot.frame).toBeNull();
    expect(snapshot.refusal).not.toBeNull();
    expect(snapshot.saveStuck).toBe(true);
    expect(saves).toEqual([]);
    session.removeSave();
    expect(saves).toEqual([null]);
    expect(asked).toEqual([]);
    session.stop();
  });
});

describe("a save whose match cannot be made", () => {
  it("opens no game, and stays until the player removes it", () => {
    const saves: unknown[] = [];
    const session = createVsAiSession({
      human: "lio",
      gameSeed: "",
      aiSeed: 11,
      clock,
      makeAi: standInAi().makeAi,
      resume: [],
      onSave: (moves) => saves.push(moves),
    });
    expect(session.getSnapshot()).toMatchObject({ frame: null, saveStuck: true });
    expect(saves).toEqual([]);
    session.removeSave();
    expect(saves).toEqual([null]);
  });
});

describe("a save the device refuses (#1156)", () => {
  /** A session whose save always resolves to `kept`. */
  function startSaving(kept: boolean | "rejects"): VsAiSession {
    return createVsAiSession({
      human: "lio",
      gameSeed: GAME_SEED,
      aiSeed: 11,
      clock,
      makeAi: standInAi({ override: viewOnly("sae") }).makeAi,
      onSave: () => (kept === "rejects" ? Promise.reject(new Error("storage failed")) : Promise.resolve(kept)),
    });
  }

  it("counts a save that fails outright (a rejected promise) as refused, with no unhandled rejection", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const failing = startSaving("rejects");
      await play(failing, 2);
      await flush();
      expect(failing.getSnapshot().saveRefused).toBe(true);
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("says so in the snapshot once a save is refused, and not when saves are kept", async () => {
    const refused = startSaving(false);
    await play(refused, 2);
    expect(refused.getSnapshot().saveRefused).toBe(true);
    const kept = startSaving(true);
    await play(kept, 2);
    expect(kept.getSnapshot().saveRefused).toBe(false);
  });

  it("raises no alarm when the shown result removed the finished game before its save was read back", async () => {
    let removed = false;
    let readBack = 0;
    const session = createVsAiSession({
      human: "lio",
      gameSeed: GAME_SEED,
      aiSeed: 11,
      clock,
      makeAi: standInAi({ override: viewOnly("sae") }).makeAi,
      // Slow storage: whether the save is there is read a moment after it was written.
      onSave: async (moves) => {
        if (moves === null) removed = true;
        await flush();
        readBack += 1;
        return !removed;
      },
    });
    session.subscribe(() => session.resultShown());
    await play(session, 500);
    await flush();
    await flush();
    expect(session.getSnapshot().frame?.view.public.status.kind).toBe("over");
    expect(removed).toBe(true);
    expect(readBack).toBeGreaterThan(1);
    expect(session.getSnapshot().saveRefused).toBe(false);
  });
});
