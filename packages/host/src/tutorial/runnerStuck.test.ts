// "Never stuck" for a whole chapter (#910; Decision (architect), #910): when the game makes a chapter's next step
// impossible (Escalation closing every country the learner could intervene in), the coach moves on to the next
// chapter once that chapter's first step's `when` comes, instead of waiting for the rest of the game.
import { lessonSchema, type Lesson } from "@terminal-dusk/content";
import type { Decision, GameEvent, PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset } from "../firstDeck.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import type { Frame } from "../types.ts";
import { startTutorial, stepTutorial, type TutorialOutput } from "./runner.ts";

const decision = (kind: Decision["kind"]): Decision => ({ id: `d-${kind}`, side: "lio", kind, options: {} });

/** A learner's (LIO's) frame on `turn`, with only the parts the runner reads. */
const frame = (turn: number, pending: Decision["kind"] | null, events: GameEvent[] = []): Frame => ({
  matchId: "m",
  seq: 1,
  viewer: "lio",
  ruleset: firstDeckRuleset.id,
  view: {
    public: { turn, status: { kind: "active" } },
    mine: { hand: [], picks: [], knowledge: [] },
  } as unknown as PlayerView,
  events,
  decision: pending === null ? null : decision(pending),
});

const intervened: GameEvent = {
  kind: "intervened",
  visibility: "public",
  side: "lio",
  country: "crimea",
  stability: 2,
  points: 4,
  draw: 3,
  result: 3,
  removed: 1,
  added: 2,
};

/** The first-game lesson's "intervene" chapter in small, then the chapter after it. */
const lesson: Lesson = lessonSchema.parse({
  id: "lesson-stuck",
  title: "Stuck",
  placeholder: true,
  deckTop: [],
  chapters: [
    {
      id: "intervene",
      title: "Intervene",
      steps: [
        {
          when: { decision: "chooseAction", side: "lio", turn: 2 },
          say: "Intervene.",
          until: { event: "intervened", side: "lio", turn: 2 },
        },
        {
          when: { event: "intervened", side: "lio", turn: 2 },
          say: "Both sides see every draw.",
          until: { decision: "playCardAs", side: "lio", turn: 2 },
        },
      ],
    },
    {
      id: "next",
      title: "Next",
      steps: [{ when: { decision: "playCardAs", side: "lio", turn: 2 }, say: "The next chapter." }],
    },
  ],
});

const run = (frames: Frame[], l: Lesson = lesson): TutorialOutput[] => {
  let runner = startTutorial(l);
  return frames.map((f) => {
    const out = stepTutorial(runner, deepFreeze(f));
    runner = out.runner;
    return out;
  });
};

describe("a chapter the game makes impossible gives way to the next chapter (#910)", () => {
  it("a step still showing, whose event never came, gives way when the next chapter's first step comes", () => {
    const outs = run([frame(2, "chooseAction"), frame(2, "placeInfluence"), frame(2, "playCardAs")]);
    expect(outs[0]).toMatchObject({ coaching: "Intervene.", chapter: { id: "intervene" } });
    // The learner placed instead (no intervention was possible): the step still shows.
    expect(outs[1]).toMatchObject({ coaching: "Intervene.", chapter: { id: "intervene" } });
    expect(outs[2]).toMatchObject({ coaching: "The next chapter.", chapter: { id: "next" } });
    expect(outs[2]!.runner).toMatchObject({ chapter: 1, step: 0, active: true });
  });

  it("a step that never showed, because the game never offered its decision, gives way the same way", () => {
    // No intervention target, so the engine never asks chooseAction: the points go straight to placing.
    const outs = run([frame(2, "placeInfluence"), frame(2, "playCardAs")]);
    expect(outs[0]).toMatchObject({ coaching: null, chapter: { id: "intervene" } });
    expect(outs[1]).toMatchObject({ coaching: "The next chapter.", chapter: { id: "next" } });
  });

  it("the chapter runs as written when its events come: no step is skipped", () => {
    const outs = run([frame(2, "chooseAction"), frame(2, null, [intervened]), frame(2, "playCardAs")]);
    expect(outs.map((o) => o.coaching)).toEqual(["Intervene.", "Both sides see every draw.", "The next chapter."]);
  });

  it("does not skip a chapter whose first step starts in the same frame as the next chapter's", () => {
    const same = { decision: "playCardAs", side: "lio", turn: 1 };
    const shared: Lesson = lessonSchema.parse({
      ...lesson,
      chapters: [
        {
          id: "influence",
          title: "Influence",
          steps: [{ when: same, say: "Influence.", until: { decision: "placeInfluence" } }],
        },
        { id: "rival-cards", title: "Rival cards", steps: [{ when: same, say: "Rival cards." }] },
      ],
    });
    const outs = run([frame(1, "playCardAs")], shared);
    expect(outs[0]).toMatchObject({ coaching: "Influence.", chapter: { id: "influence" } });
  });
});
