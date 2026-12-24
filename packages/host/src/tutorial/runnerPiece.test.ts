// The piece of the screen the showing step explains goes to the app with its words (#781), and Skip ends the coaching
// for the game (owner's decision on #781).
import { lessonSchema, type Lesson } from "@terminal-dusk/content";
import type { AnswerValue, GameEvent, PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset } from "../firstDeck.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import type { Frame } from "../types.ts";
import { skipTutorial, startTutorial, stepTutorial, type TutorialOutput } from "./runner.ts";

const placed: GameEvent = { kind: "influencePlaced", visibility: "public", side: "lio", country: "france", cost: 1 };
const moved: GameEvent = { kind: "scoreChanged", visibility: "public", from: 0, to: 1 };
const scored: GameEvent = { kind: "regionScored", visibility: "public", region: "europe", lio: 2, sae: 1 };

const frame = (events: GameEvent[] = [], over = false): Frame => ({
  matchId: "m",
  seq: 1,
  viewer: "lio",
  ruleset: firstDeckRuleset.id,
  view: {
    public: { turn: 1, status: over ? { kind: "over", winner: "lio", reason: "score" } : { kind: "active" } },
    mine: { hand: [], picks: [], knowledge: [] },
  } as unknown as PlayerView,
  events,
  decision: null,
});

const lesson: Lesson = lessonSchema.parse({
  id: "lesson-pieces",
  title: "Pieces",
  placeholder: true,
  deckTop: [],
  chapters: [
    {
      id: "ch1",
      title: "Opening",
      steps: [
        {
          when: { start: true },
          say: "Your cards.",
          piece: "hand",
          allow: [{ kind: "playCardAs", card: "e1-lio-001" }],
          until: { event: "influencePlaced" },
        },
        {
          when: { event: "scoreChanged" },
          say: "A country.",
          piece: { country: "mexico" },
          until: { event: "scoreChanged" },
        },
        { when: { event: "regionScored" }, say: "Scoring.", piece: "status" },
      ],
    },
  ],
});

const run = (frames: Frame[]): TutorialOutput[] => {
  let runner = startTutorial(lesson);
  return frames.map((f) => {
    const out = stepTutorial(runner, deepFreeze(f));
    runner = out.runner;
    return out;
  });
};
/** A frame where the learner holds the first step's card and may play either of two. */
const holding: Frame = {
  ...frame(),
  view: { ...frame().view, mine: { hand: ["e1-lio-001", "e1-lio-002"], picks: [], knowledge: [] } },
  decision: {
    id: "d",
    side: "lio",
    kind: "playCardAs",
    options: { from: "hand", uses: { own: ["points"], rival: ["points"], neutral: ["points"] } },
  },
};
/** An answer the first step refuses. */
const other = { kind: "playCardAs", card: "e1-lio-002", as: "points" } as AnswerValue;

describe("the showing step's piece (#781)", () => {
  it("comes with the step's words, stays while it shows, and is null between steps", () => {
    const pieces = run([frame(), frame(), frame([placed]), frame([moved])]).map((o) => o.piece);
    expect(pieces).toEqual(["hand", "hand", null, { country: "mexico" }]);
  });

  it("comes with a step shown at the game's end, and is null once nothing shows", () => {
    const outs = run([frame(), frame([placed]), frame([moved]), frame([moved, scored], true), frame([], true)]);
    expect(outs[3]).toMatchObject({ coaching: "Scoring.", piece: "status", coachingOver: true });
    expect(outs[4]).toMatchObject({ coaching: null, piece: null });
    // A game that ends before the waiting step's event shows nothing.
    expect(run([frame(), frame([placed]), frame([], true)])[2]!.piece).toBeNull();
  });
});

describe("Skip (#781; owner: it ends the coaching for this game)", () => {
  it("lifts the step's limits and shows nothing, as after the last chapter", () => {
    const shown = run([holding])[0]!;
    expect(shown.allows(other)).toBe(false);
    const skipped = skipTutorial(deepFreeze(shown.runner));
    expect(skipped).toMatchObject({
      coaching: null,
      why: null,
      tip: null,
      box: null,
      chapter: null,
      style: null,
      piece: null,
    });
    expect(skipped.coachingOver).toBe(true);
    expect(skipped.allows(other)).toBe(true);
  });

  it("stays skipped in every later frame, whatever happens in the game", () => {
    const skipped = skipTutorial(run([holding])[0]!.runner);
    for (const next of [frame([placed]), frame([moved]), frame([scored], true)]) {
      const out = stepTutorial(skipped.runner, next);
      expect(out).toMatchObject({ coaching: null, piece: null, coachingOver: true });
      expect(out.allows(other)).toBe(true);
    }
  });
});
