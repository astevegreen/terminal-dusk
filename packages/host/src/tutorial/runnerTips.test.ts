// The learner's OK, and the tips that follow the coached turn (owner, 24 Dec 2026; docs/design/tutorial.md, "Tips"): a
// small lesson over frames with only the parts the runner reads.
import { lessonSchema, type Lesson } from "@terminal-dusk/content";
import type { AnswerValue, Decision, GameEvent, PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset } from "../firstDeck.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import type { Frame } from "../types.ts";
import { okTutorial, skipTutorial, startTutorial, stepTutorial, type TutorialOutput } from "./runner.ts";

const event = (kind: "scoreChanged" | "escalationChanged"): GameEvent =>
  ({ kind, visibility: "public", from: 0, to: 1 }) as GameEvent;
const moved = event("scoreChanged");
const escalated = event("escalationChanged");
const placed: GameEvent = { kind: "influencePlaced", visibility: "public", side: "lio", country: "france", cost: 1 };
const scored: GameEvent = { kind: "regionScored", visibility: "public", region: "europe", lio: 2, sae: 1 };

/** A learner's frame on `turn`; `pending` is the kind of decision it waits for. */
const frame = (turn: number, pending: Decision["kind"] | null, events: GameEvent[] = []): Frame =>
  deepFreeze({
    matchId: "m",
    seq: 1,
    viewer: "lio",
    ruleset: firstDeckRuleset.id,
    view: {
      public: { turn, status: { kind: "active" } },
      mine: { hand: [], picks: [], knowledge: [] },
    } as unknown as PlayerView,
    events,
    decision: pending === null ? null : { id: `d-${pending}`, side: "lio", kind: pending, options: {} },
  });

const lesson: Lesson = lessonSchema.parse({
  id: "lesson-tips",
  title: "Tips",
  placeholder: true,
  deckTop: [],
  chapters: [
    {
      id: "goal",
      title: "The goal",
      steps: [
        { when: { start: true }, say: "The goal.", okGoesOn: true, until: { turn: 1, event: "influencePlaced" } },
      ],
    },
    {
      id: "bid",
      title: "The bid",
      steps: [
        {
          when: { decision: "bidContingency" },
          say: "Bid.",
          until: { decision: "chooseCard", turn: 1 },
          allow: [{ kind: "pass" }],
        },
      ],
    },
  ],
  after: {
    from: { decision: "chooseCard", side: "lio", turn: 2 },
    tips: [
      {
        id: "basics",
        when: { decision: "chooseCard", turn: 2 },
        say: "The basics.",
        until: { event: "influencePlaced" },
      },
      { id: "regions", when: { decision: "chooseCard", turn: 2 }, say: "Regions.", why: "In full.", piece: "status" },
      { id: "score", when: { event: "scoreChanged" }, say: "The score." },
      { id: "crisis", when: { event: "escalationChanged" }, if: [{ kind: "gameOver" }], say: "Never." },
    ],
    ends: { when: { event: "regionScored" }, say: "Era 1 scores now." },
  },
});

/** Steps through `frames`; "ok" presses the button on the frame before. */
const run = (...moves: (Frame | "ok")[]): TutorialOutput => {
  let out: TutorialOutput = { ...skipTutorial(startTutorial(lesson)), runner: startTutorial(lesson) };
  let last: Frame | null = null;
  for (const move of moves) {
    out = move === "ok" ? okTutorial(out.runner, last!) : stepTutorial(out.runner, move);
    if (move !== "ok") last = move;
  }
  return out;
};
const bid = frame(1, "bidContingency");
const turn2 = frame(2, "chooseCard");

describe("the learner's OK on a coached step", () => {
  it("goes on to the next step in the same frame when the step says so", () => {
    expect(run(bid)).toMatchObject({ coaching: "The goal.", box: { number: 1, of: 2 } });
    expect(run(bid, "ok")).toMatchObject({ coaching: "Bid.", box: { number: 2, of: 2 }, tip: null });
  });

  it("keeps a step that waits for OK when the rival moves, though the next chapter could start (24 Dec 2026)", () => {
    expect(run(bid, bid).coaching).toBe("The goal.");
    expect(run(bid, bid, "ok").coaching).toBe("Bid.");
  });

  it("changes nothing on any other step, whose limits stay", () => {
    const out = run(bid, "ok", "ok");
    expect(out.coaching).toBe("Bid.");
    expect(out.allows({ kind: "openingOrder", place: "first" })).toBe(true);
    expect(out.runner).toEqual(run(bid, "ok").runner);
  });

  it("does nothing once the coaching is over", () => {
    const ended = skipTutorial(startTutorial(lesson));
    expect(okTutorial(ended.runner, bid)).toMatchObject({ coaching: null, coachingOver: true });
  });
});

describe("the tips", () => {
  it("start on turn 2 whatever step was showing, and never limit an answer", () => {
    for (const before of [[bid], [bid, "ok"] as const, [frame(1, "placeInfluence", [placed])]]) {
      const out = run(...before, turn2);
      expect(out).toMatchObject({ coaching: "The basics.", tip: "basics", box: null, chapter: null, style: "hint" });
      expect(out.allows({ kind: "anything" } as unknown as AnswerValue)).toBe(true);
    }
  });

  it("show one at a time: OK brings the next, with its own Why? and piece, then none", () => {
    expect(run(turn2)).toMatchObject({ why: null, piece: null });
    expect(run(turn2, "ok")).toMatchObject({ coaching: "Regions.", tip: "regions", why: "In full.", piece: "status" });
    expect(run(turn2, "ok", "ok")).toMatchObject({ coaching: null, tip: null, coachingOver: false });
  });

  it("clear without an OK when their until comes, and the next one waiting shows", () => {
    expect(run(turn2, frame(2, null, [placed])).coaching).toBe("Regions.");
  });

  it("never show twice", () => {
    expect(run(turn2, "ok", "ok", turn2).coaching).toBeNull();
  });

  it("give way to a newer one, which drops the tip already read and keeps the one not yet seen", () => {
    const newer = run(turn2, frame(2, "playCardAs", [moved]));
    expect(newer.coaching).toBe("The score.");
    expect(newer.runner.tips!.waiting.map((w) => w.id)).toEqual(["score", "regions"]);
  });

  it("whose `while` fails before the learner has seen it comes back the next time its moment does", () => {
    const crisis = {
      id: "crisis-next",
      when: { event: "escalationChanged" as const },
      say: "At {escalation}.",
      while: [{ kind: "crisisNext" as const }],
    };
    const l: Lesson = { ...lesson, after: { ...lesson.after!, tips: [...lesson.after!.tips, crisis] } };
    const at = (escalation: number, pending: Decision["kind"] | null): Frame => {
      const f = frame(2, pending, [escalated]);
      return deepFreeze({ ...f, view: { ...f.view, public: { ...f.view.public, escalation } } });
    };
    const steps = (...frames: Frame[]) => {
      let { runner } = run(turn2, "ok", "ok");
      runner = { ...runner, lesson: l };
      return frames.map((f) => {
        const out = stepTutorial(runner, f);
        runner = out.runner;
        return out.coaching;
      });
    };
    expect(steps(at(5, null), at(4, null), at(5, "playCardAs"))).toEqual(["At 5.", null, "At 5."]);
    // Seen, it has been said, and never shows again.
    expect(steps(at(5, "playCardAs"), at(4, null), at(5, null))).toEqual(["At 5.", null, null]);
  });

  it("wait for their conditions as well as their moment", () => {
    expect(run(turn2, "ok", "ok", frame(2, null, [escalated])).coaching).toBeNull();
  });

  it("end with the last words, after which nothing more shows", () => {
    const end = frame(3, null, [scored]);
    expect(run(turn2, end)).toMatchObject({ coaching: "Era 1 scores now.", tip: null, coachingOver: true });
    expect(run(turn2, end, end)).toMatchObject({ coaching: null, coachingOver: true });
  });
});
