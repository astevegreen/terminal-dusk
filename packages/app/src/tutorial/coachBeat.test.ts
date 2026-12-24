// The coach's beat (owner, 13 Dec 2026): at Instant move speed a step that shows while the learner cannot act (words
// on a draw, shown while the AI replies) would be on screen for a moment only,
// so the AI's reply waits a beat while that step's words first show. The learner genuinely cannot act meanwhile.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { fakeTimers } from "../transport/test/remoteGame.ts";
import { flush } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { COACH_BEAT_MS, coachBeatFor } from "./coachBeat.ts";
import { playUntil } from "./test/playTutorial.ts";
import { createTutorialSession } from "./tutorialSession.ts";
import type { TutorialSession } from "./tutorialSession.ts";

const LOG_WORDS = "Both sides see every draw.";
/** A lesson that has the learner intervene, then speaks of the draw while the AI is to move. */
const real = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
const lesson: Lesson = {
  id: real.id,
  title: real.title,
  placeholder: false,
  deckTop: real.deckTop,
  chapters: [
    {
      id: "draws",
      title: "Draws",
      steps: [
        {
          style: "coach",
          when: { decision: "playCardAs", side: "lio" },
          allow: [{ kind: "playCardAs", as: "points" }],
          until: { decision: "chooseAction", side: "lio" },
          say: "Play a card for its points.",
        },
        {
          style: "coach",
          when: { decision: "chooseAction", side: "lio" },
          allow: [{ kind: "chooseAction", action: "intervene" }],
          until: { event: "intervened", side: "lio" },
          say: "Intervene.",
        },
        { style: "hint", when: { event: "intervened", side: "lio" }, say: LOG_WORDS },
        { style: "hint", when: { decision: "playCardAs", side: "lio" }, say: "Play on." },
      ],
    },
  ],
};

function start(beatMs: number, timers = fakeTimers()): { started: TutorialSession; timers: typeof timers } {
  const started = createTutorialSession({
    lesson,
    edition: "free",
    clock: () => 1_700_000_000_000,
    newSeed: () => "tutorial-coach-seed",
    newAiSeed: () => 5,
    makeAi: standInAi().makeAi,
    coachBeatMs: () => beatMs,
    timers,
  });
  return { started, timers };
}

const showsLog = (s: TutorialSession): boolean => s.match!.coaching().text?.startsWith(LOG_WORDS) ?? false;

/** Plays on, firing any beat that waits, until `done`; the beats fired, in order. */
async function playFiring(
  started: TutorialSession,
  timers: ReturnType<typeof fakeTimers>,
  done: (s: TutorialSession) => boolean,
): Promise<string[]> {
  const held: string[] = [];
  for (let i = 0; i < 400; i++) {
    await playUntil(started, (s) => done(s) || timers.waiting().length > 0);
    if (done(started)) return held;
    held.push(started.match!.coaching().text ?? "");
    timers.fire();
  }
  throw new Error("never got there");
}

describe("the coach's beat at Instant move speed", () => {
  it("holds the AI's reply while the Log step first shows, so the step stays on screen, then lets it reply", async () => {
    const { started, timers } = start(COACH_BEAT_MS);
    await playFiring(started, timers, (s) => showsLog(s) && timers.waiting().length > 0);
    const { session } = started;
    const frame = session.getSnapshot().frame!;
    // The learner has nothing to answer: the AI is to move.
    expect(frame.decision).toBeNull();
    expect(timers.waiting()).toEqual([COACH_BEAT_MS]);
    for (let i = 0; i < 5; i++) await flush();
    expect(session.getSnapshot().frame!.seq).toBe(frame.seq);
    expect(showsLog(started)).toBe(true);
    timers.fire();
    await playUntil(started, (s) => s.session.getSnapshot().frame!.seq > frame.seq);
    expect(session.getSnapshot().refusal).toBeNull();
    session.stop();
  });

  it("holds only for steps whose words show while the learner cannot act, once each", async () => {
    const { started, timers } = start(COACH_BEAT_MS);
    const held = await playFiring(started, timers, (s) => s.match!.coaching().over);
    expect(held.some((text) => text.startsWith(LOG_WORDS))).toBe(true);
    expect(new Set(held).size).toBe(held.length);
    started.session.stop();
  });

  it("holds nothing at other speeds, where the move player gives the beat (no wait set)", async () => {
    const { started, timers } = start(0);
    let sawLog = false;
    started.match!.subscribeCoaching(() => {
      sawLog ||= showsLog(started);
      expect(timers.waiting()).toEqual([]);
    });
    await playUntil(started, (s) => s.match!.coaching().over);
    expect(sawLog).toBe(true);
    expect(timers.waiting()).toEqual([]);
    started.session.stop();
  });

  it("a beat still waiting when the session stops is cleared", async () => {
    const { started, timers } = start(COACH_BEAT_MS);
    await playFiring(started, timers, (s) => showsLog(s) && timers.waiting().length > 0);
    started.session.stop();
    expect(timers.waiting()).toEqual([]);
  });

  it("is given at Instant only: the other speeds play the AI's move over their own beats", () => {
    expect(coachBeatFor("instant")).toBe(COACH_BEAT_MS);
    for (const speed of ["slow", "normal", "fast"] as const) expect(coachBeatFor(speed)).toBe(0);
  });
});
