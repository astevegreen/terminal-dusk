// The real tutorial lesson's tips on turns 2 and 3 (owner, 24 Dec 2026; docs/design/tutorial.md, "Tips"), played through
// a real first-deck tutorial game (test/playLesson.ts).
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import type { GameEvent } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { playLesson, type Played } from "../test/playLesson.ts";
import type { Frame } from "../types.ts";
import { okTutorial, startTutorial, stepTutorial } from "./runner.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const pressing = (seen?: (f: Frame) => Frame): Played => playLesson(lesson, undefined, seen, undefined, true);
const pressingNothing = (seen: (f: Frame) => Frame): Played => playLesson(lesson, undefined, seen);
const game = pressing();
const tip = (g: Played, id: string) => g.tips.find((t) => t.id === id);

/** `change` made to every frame of turn `turn` in which the learner has a decision of `kind`. */
const onDecision =
  (kind: string, turn: number, change: (f: Frame) => Frame) =>
  (f: Frame): Frame =>
    f.decision?.kind === kind && f.view.public.turn === turn ? change(f) : f;
const escalation =
  (level: number) =>
  (f: Frame): Frame => ({
    ...f,
    events: [...f.events, { kind: "escalationChanged", visibility: "public", from: level - 1, to: level } as GameEvent],
    view: { ...f.view, public: { ...f.view.public, escalation: level } },
  });

describe("the tips of a real game", () => {
  it("come after the nine boxes: the basics and how regions score as turn 2 starts, then each new thing as it comes", () => {
    const at = game.tips.map((t) => [t.turn, t.id]);
    // SAE's Second Chechen War and Embassy Bombings raise Escalation, so a region closes early in turn 2.
    expect(at.slice(0, 4)).toEqual([
      [2, "basics"],
      [2, "regions"],
      [2, "closed-regions"],
      [2, "realign"],
    ]);
    expect(at).toContainEqual([3, "tech-race"]);
  });

  it("each show once", () => {
    const ids = game.tips.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("have every slot filled", () => {
    for (const { text } of game.tips) expect(text).not.toMatch(/[{}]/);
  });

  it("end with the words for Era 1's scoring, and then the coaching is over", () => {
    expect(game.last).toBe("Era 1 scores now, one region at a time.");
    expect(game.over).toBe(true);
  });

  it("leave a learner who never presses OK the same tips to read, none lost", () => {
    // Seed "s2": on the default seed Escalation closes a region twice before the unhurried learner answers, and the
    // tip comes once more, as docs/design/tutorial.md allows.
    const still = playLesson(lesson, undefined, undefined, "s2");
    const pressed = playLesson(lesson, undefined, undefined, "s2", true);
    expect(still.tips.map((t) => t.id).toSorted()).toEqual(pressed.tips.map((t) => t.id).toSorted());
    // On the default seed too, where only that repeat differs, no tip is lost.
    const read = (run: ReturnType<typeof playLesson>): string[] => [...new Set(run.tips.map((t) => t.id))].toSorted();
    expect(read(playLesson(lesson))).toEqual(read(playLesson(lesson, undefined, undefined, undefined, true)));
  });
});

describe("the tips that wait for the board", () => {
  it("Credibility: on the turn's last play, only while points are still owed", () => {
    expect(tip(game, "credibility")!.text).toBe(
      "Spend 2 more points on interventions this turn, or SAE gains 1 step. That's Credibility.",
    );
    const paid = onDecision("playCardAs", 2, (f) => ({
      ...f,
      view: { ...f.view, public: { ...f.view.public, credibility: { lio: 2, sae: 0 } } },
    }));
    expect(tip(pressing(paid), "credibility")).toBeUndefined();
  });

  it("closed regions: names every region Escalation has closed", () => {
    const g = pressing(onDecision("chooseCard", 2, escalation(4)));
    expect(tip(g, "closed-regions")!.text).toBe(
      "Escalation 4 closes Eastern Europe and Central Asia and East and South Asia to interventions and realignments. " +
        "You can still place there.",
    );
    expect(tip(g, "crisis")).toBeUndefined();
  });

  it("closed regions and the crisis: say what Escalation is now, and go once they are no longer true", () => {
    /** The coach's words after each of `levels` in turn, on a LIO play of turn 2, with no OK pressed. */
    const said = (...levels: number[]): (string | null)[] => {
      let start: Frame | null = null;
      let base: Frame | null = null;
      playLesson(lesson, undefined, (f) => {
        if (f.view.public.turn === 2 && f.decision?.kind === "chooseCard") start ??= f;
        if (f.view.public.turn === 2 && f.decision?.kind === "playCardAs") base ??= f;
        return f;
      });
      // Turn 2's own two tips, read and gone.
      let { runner } = stepTutorial(startTutorial(lesson), start!);
      runner = okTutorial(okTutorial(runner, start!).runner, start!).runner;
      return levels.map((level) => {
        const out = stepTutorial(runner, escalation(level)(base!));
        runner = out.runner;
        return out.coaching;
      });
    };
    const first = (words: string | null) => words?.split(" to interventions")[0] ?? null;
    const three = "Escalation 3 closes Eastern Europe and Central Asia";
    const four = "Escalation 4 closes Eastern Europe and Central Asia and East and South Asia";
    expect(said(3, 4, 3, 2).map(first)).toEqual([three, four, three, null]);
    // The crisis tip waits behind the other, unseen, and is never brought up once Escalation has fallen.
    expect(said(5, 4).map(first)[1]).toBe(four);
    expect(said(5, 2)[1]).toBeNull();
  });

  it("Credibility: counts what is still owed as the learner spends, and goes once nothing is", () => {
    const words = (spent: number) => {
      const g = pressingNothing((f) =>
        f.view.public.turn === 2 && f.view.public.playsMade > 2
          ? { ...f, view: { ...f.view, public: { ...f.view.public, credibility: { lio: spent, sae: 0 } } } }
          : f,
      );
      return g.tips.filter((t) => t.id === "credibility").map((t) => t.text.split(" on ")[0]);
    };
    expect(words(0)).toEqual(["Spend 2 more points"]);
    expect(words(1)).toEqual(["Spend 2 more points", "Spend 1 more point"]);
    // After the learner has paid, no frame of the turn says a point is owed.
    let runner = startTutorial(lesson);
    const after: (string | null)[] = [];
    playLesson(lesson, undefined, (f) => {
      const pub = f.view.public;
      const paid = pub.turn === 2 && pub.playsMade > 2;
      const frame = paid ? { ...f, view: { ...f.view, public: { ...pub, credibility: { lio: 2, sae: 0 } } } } : f;
      const out = stepTutorial(runner, frame);
      runner = out.runner;
      if (paid) after.push(out.tip);
      return f;
    });
    expect(after.length).toBeGreaterThan(0);
    expect(after).not.toContain("credibility");
  });

  it("a crisis: warned of at Escalation 5", () => {
    expect(tip(pressing(onDecision("chooseCard", 2, escalation(5))), "crisis")!.text).toBe(
      "One more step is a crisis, and it costs score to whoever causes it.",
    );
  });

  it("the tech race: only when the learner's points can pay for it", () => {
    const cantPay = onDecision("chooseAction", 3, (f) => ({
      ...f,
      decision: {
        ...f.decision!,
        options: {
          ...f.decision!.options,
          actions: (f.decision!.options as { actions: string[] }).actions.filter((a) => a !== "techRace"),
        } as never,
      },
    }));
    expect(tip(pressing(cantPay), "tech-race")).toBeUndefined();
  });

  it("the two abilities: each when it is first used", () => {
    const events: GameEvent[] = [
      { kind: "abilityBonus", visibility: "public", side: "sae", amount: 1 },
      { kind: "abilityRedraw", visibility: "public", side: "lio", deck: "lio", setAside: 1 },
    ];
    const g = pressing(onDecision("chooseCard", 3, (f) => ({ ...f, events: [...f.events, ...events] })));
    expect(tip(g, "resilient")!.text).toBe("Resilient institutions set your 1 aside, and you drew again.");
    expect(tip(g, "unified")!.text).toBe("Unified command: SAE's card played for points counted 1 more.");
  });
});
