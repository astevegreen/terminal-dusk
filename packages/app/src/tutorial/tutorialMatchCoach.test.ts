// What the tutorial match tells the coach panel besides its words (#781): the piece the step explains, which step it
// is (so a folded panel opens again at the next one), and Skip, which ends the coaching and lifts its limits.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import { describe, expect, it, vi } from "vitest";
import { flush } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { playUntil } from "./test/playTutorial.ts";
import type { TutorialCoaching } from "./tutorialMatch.ts";
import { createTutorialSession } from "./tutorialSession.ts";
import type { TutorialSession } from "./tutorialSession.ts";

const real = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
const start = (): TutorialSession =>
  createTutorialSession({
    lesson: real,
    edition: "free",
    clock: () => 1_700_000_000_000,
    newSeed: () => "tutorial-coach-seed",
    newAiSeed: () => 5,
    makeAi: standInAi().makeAi,
  });

/**
 * A started session played through the opening before turn 1 (#1073), at the lesson's first coach step: the tracks hint
 * (#1100) shows before it, from the first frame, and limits nothing.
 */
async function atFirstStep(): Promise<TutorialSession> {
  const started = start();
  await playUntil(started, (s) => s.match!.coaching().style === "coach");
  return started;
}

describe("the tutorial match tells the coach panel (#781)", () => {
  it("the showing step's piece, and a new name for each step", async () => {
    const started = await atFirstStep();
    const first = started.match!.coaching();
    expect(first.piece).toBe("hand");
    await playUntil(started, (s) => s.match!.coaching().step !== first.step);
    // The opening's second step is about the whole map, so it names no piece.
    expect(started.match!.coaching().piece).toBeNull();
    expect(started.match!.coaching().text).not.toBeNull();
    started.session.stop();
  });

  it("keeps the last step's name between steps, with no piece", async () => {
    const started = start();
    await flush();
    const match = started.match!;
    const seen: TutorialCoaching[] = [match.coaching()];
    // Every change, not only those at the learner's decisions: the quiet frames are mostly the rival's.
    match.subscribeCoaching(() => seen.push(match.coaching()));
    await playUntil(started, (s) => s.match!.coaching().over);
    const quiet = seen.flatMap((c, i) => (i > 0 && c.text === null && !c.over ? [[seen[i - 1]!, c] as const] : []));
    expect(quiet.length, "the lesson has frames between steps").toBeGreaterThan(0);
    for (const [before, between] of quiet) expect(between).toMatchObject({ step: before.step, piece: null });
    started.session.stop();
  });

  it("Skip ends the coaching, lifts the limits, tells its listeners, and the game goes on", async () => {
    const started = await atFirstStep();
    const match = started.match!;
    const refused = match.legalAnswers("lio").filter((a) => !match.coaching().allows(a));
    expect(refused.length, "the first step limits the learner's answers").toBeGreaterThan(0);
    const listener = vi.fn();
    match.subscribeCoaching(listener);
    match.skip();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(match.coaching()).toMatchObject({ text: null, chapter: null, style: null, piece: null, over: true });
    expect(match.coaching().step).toBe("over");
    const seq = started.session.getSnapshot().frame!.seq;
    await started.session.answer(refused[0]!);
    await flush();
    expect(started.session.getSnapshot().refusal).toBeNull();
    expect(started.session.getSnapshot().frame!.seq).toBeGreaterThan(seq);
    expect(match.coaching()).toMatchObject({ text: null, piece: null, over: true });
    started.session.stop();
  });
});

describe("the tutorial match passes the lesson's asides to the coach panel (#832)", () => {
  it("carries the runner's aside, which is a line of the lesson, shows from the first bid prompt (#1080) and is null after", async () => {
    const started = start();
    await flush();
    const match = started.match!;
    // The first frame is LIO's bid prompt, and the opening aside already shows there.
    expect(match.coaching().aside).toBe(real.asides!.find((a) => "decision" in a.when)!.say);
    const seen: (string | null)[] = [];
    match.subscribeCoaching(() => seen.push(match.coaching().aside));
    await playUntil(started, (s) => s.match!.coaching().over);
    const lines = new Set((real.asides ?? []).map((a) => a.say));
    const shown = seen.filter((a): a is string => a !== null);
    expect(shown.length, "an aside showed in this game").toBeGreaterThan(0);
    for (const aside of shown) expect(lines.has(aside)).toBe(true);
    expect(match.coaching().aside, "none once the coaching is over").toBeNull();
    started.session.stop();
  });
});

describe("the tutorial's AI (#1090)", () => {
  it("is asked for at the Easy tier in the tutorial style, the gentler Easy", () => {
    const makeAi = vi.fn(standInAi().makeAi);
    const started = createTutorialSession({
      lesson: real,
      edition: "free",
      clock: () => 1_700_000_000_000,
      newSeed: () => "tutorial-style-seed",
      newAiSeed: () => 5,
      makeAi,
    });
    expect(makeAi).toHaveBeenCalledTimes(1);
    expect(makeAi.mock.calls[0]?.slice(3)).toEqual(["easy", "tutorial"]);
    started.session.stop();
  });
});
