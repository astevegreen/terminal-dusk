// Why the coach refuses an answer (#916): one short line saying what the coach asks for instead, built from the step's
// own allow; no line for an answer it allows, nor once the coaching is over or the learner would be stuck.
import { lessonSchema, type Lesson } from "@terminal-dusk/content";
import type { AnswerValue, Decision, PlayerView } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckCardName, firstDeckRuleset } from "../firstDeck.ts";
import { deepFreeze } from "../test/deepFreeze.ts";
import type { Frame } from "../types.ts";
import { neverStuck } from "./fallback.ts";
import { skipTutorial, startTutorial, stepTutorial } from "./runner.ts";

const decide = (kind: Decision["kind"], options: Decision["options"]): Decision => ({
  id: `d-${kind}`,
  side: "lio",
  kind,
  options,
});

const frame = (decision: Decision): Frame =>
  deepFreeze({
    matchId: "m",
    seq: 1,
    viewer: "lio",
    ruleset: firstDeckRuleset.id,
    view: {
      public: {
        turn: 1,
        status: { kind: "active" },
        map: { countries: [{ id: "france", name: "France" }] },
      },
      mine: { hand: ["e1-lio-001", "e1-sae-001"], picks: [], knowledge: [] },
    } as unknown as PlayerView,
    events: [],
    decision,
  });

const lesson: Lesson = lessonSchema.parse({
  id: "lesson-ask",
  title: "Ask",
  placeholder: true,
  deckTop: [],
  chapters: [
    {
      id: "ch1",
      title: "Asks",
      steps: [
        {
          when: { decision: "playCardAs" },
          say: "Play the first card for its points.",
          allow: [{ kind: "playCardAs", card: "e1-lio-001", as: "points" }],
        },
        {
          when: { decision: "chooseAction" },
          say: "Intervene in France, or race.",
          allow: [
            { kind: "chooseAction", action: "intervene", country: "france" },
            { kind: "chooseAction", action: "techRace" },
          ],
        },
        {
          when: { decision: "placeInfluence" },
          say: "Place in France.",
          allow: [{ kind: "placeInfluence", country: "france" }],
        },
        { when: { decision: "rivalEventOrder" }, say: "After.", allow: [{ kind: "rivalEventOrder", event: "after" }] },
      ],
    },
  ],
});

const play = decide("playCardAs", {
  from: "hand",
  uses: { own: ["event", "points"], rival: ["event", "points"], neutral: ["event", "points"] },
});

/** The output for a fresh runner on `lesson`, stepped to the step whose trigger is `f`'s decision. */
function outputAt(f: Frame) {
  let runner = startTutorial(lesson);
  // Straight to the step the decision triggers: these steps have no "until", so each needs only its own decision.
  const steps = lesson.chapters[0]!.steps;
  const index = steps.findIndex((s) => "decision" in s.when && s.when.decision === f.decision?.kind);
  runner = { ...runner, step: index };
  return stepTutorial(runner, f);
}

describe("what the coach asks for instead", () => {
  it("names the card and its use for a play the step refuses", () => {
    const out = outputAt(frame(play));
    const refused: AnswerValue = { kind: "playCardAs", card: "e1-lio-001", as: "event" };
    expect(out.unavailable(refused)).toBe(`The coach asks for ${firstDeckCardName("e1-lio-001")} for its points`);
    expect(out.unavailable({ kind: "playCardAs", card: "e1-lio-001", as: "points" })).toBeNull();
  });

  it("names each action the step allows, with its country, joined with or", () => {
    const menu = decide("chooseAction", {
      points: 3,
      actions: ["place", "intervene", "techRace"],
      targets: ["france"],
    });
    const out = outputAt(frame(menu));
    expect(out.unavailable({ kind: "chooseAction", action: "place" })).toBe(
      "The coach asks for an intervention in France or the tech race",
    );
    expect(out.unavailable({ kind: "chooseAction", action: "techRace" })).toBeNull();
  });

  it("names the country for a placing, and the order for a rival's event", () => {
    const placing = outputAt(frame(decide("placeInfluence", { points: 2, countries: ["france", "germany"] })));
    expect(placing.unavailable({ kind: "placeInfluence", country: "germany" })).toBe("The coach asks for France");
    const order = outputAt(frame(decide("rivalEventOrder", {})));
    expect(order.unavailable({ kind: "rivalEventOrder", event: "before" })).toBe("The coach asks for the points first");
  });

  it("gives no line once the coaching is over, or when the learner would otherwise be stuck", () => {
    const refused: AnswerValue = { kind: "playCardAs", card: "e1-lio-001", as: "event" };
    expect(skipTutorial(startTutorial(lesson)).unavailable(refused)).toBeNull();
    const out = outputAt(frame(play));
    expect(neverStuck(out, [refused]).unavailable(refused)).toBeNull();
  });
});
