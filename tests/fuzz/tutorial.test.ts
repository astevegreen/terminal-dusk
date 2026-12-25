// Every bundled tutorial lesson plays to the end (#640): the learner (LIO) sends only answers the runner allows, the
// Easy AI plays SAE with a fixed AI seed, and the coaching ends before the game does. A few games per lesson and
// edition, not FUZZ_GAMES: each is a whole game on the six-region map.
import { easyAnswer, seededRandom, TUTORIAL_WEIGHTS } from "@terminal-dusk/ai";
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import { legalAnswers } from "@terminal-dusk/engine";
import type { AnswerValue } from "@terminal-dusk/engine";
import {
  hostCreate,
  hostSubmit,
  okTutorial,
  rivalLeadAnswer,
  startTutorial,
  stepTutorial,
  tutorialConfig,
} from "@terminal-dusk/host";
import type { HostResult, TutorialEdition } from "@terminal-dusk/host";
import { firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { MAX_ANSWERS } from "./play.ts";

// tutorial-4 since the AI's guess kept to the eras already started (#1162): in tutorial-2's full placeholder game the
// Easy AI then took the score track to its end on turn 3 against the learner's random answers (no crisis, no bad
// choice; on main that game ended on turn 10), so it no longer showed a full game going past turn 3.
// tutorial-5 since Easy avoided its own crisis (#1164): tutorial-3's full placeholder game then also ended on turn 3.
const SEEDS = ["tutorial-1", "tutorial-4", "tutorial-5"];
const EDITIONS: readonly TutorialEdition[] = ["full", "free"];
/** The AI's own seed, the same in every game, so a failure plays again exactly. */
const AI_SEED = 640;
/** A whole six-region game takes well under a second; this leaves room for a loaded machine. */
const TIME_LIMIT = Math.max(60_000, SEEDS.length * EDITIONS.length * TUTORIAL_LESSONS.length * 5_000);

/** `shown` holds each step that showed, as "chapter/step"; `tips`, each tip; `lines`, every coaching text the learner saw. */
type Outcome = {
  coachingOverTurn: number | null;
  finalTurn: number;
  stuck: string[];
  shown: Set<string>;
  tips: Set<string>;
  lines: Set<string>;
};

function unwrap(r: ReturnType<typeof hostCreate>): HostResult {
  if (!r.ok) throw new Error(`host refused: ${r.error.code} ${r.error.message ?? ""}`);
  return r.value;
}

/** Plays `lesson` in `edition` from `seed` to game over, the learner picking among the answers the runner allows. */
function playLesson(lesson: Lesson, edition: TutorialEdition, seed: string): Outcome {
  const random = seededRandom(AI_SEED);
  let host = unwrap(hostCreate(firstDeckRuleset, tutorialConfig(lesson, edition), seed, 0));
  let runner = startTutorial(lesson);
  let output = stepTutorial(runner, host.frames.lio);
  const outcome: Outcome = {
    coachingOverTurn: null,
    finalTurn: 0,
    stuck: [],
    shown: new Set(),
    tips: new Set(),
    lines: new Set(),
  };
  const note = (): void => {
    if (output.coaching === null) return;
    if (output.tip !== null) outcome.tips.add(output.tip);
    else if (output.chapter !== null) outcome.shown.add(`${output.chapter.id}/${output.runner.step}`);
    outcome.lines.add(output.coaching);
  };
  /** The learner reads what shows and presses OK, until OK brings nothing new. */
  const readAll = (): void => {
    for (let before: string | null = null; output.coaching !== null && output.coaching !== before;) {
      note();
      before = output.coaching;
      output = okTutorial(output.runner, host.frames.lio);
    }
  };
  for (let n = 0; n < MAX_ANSWERS && host.record.status.kind === "active"; n++) {
    readAll();
    runner = output.runner;
    if (output.coachingOver && outcome.coachingOverTurn === null)
      outcome.coachingOverTurn = host.frames.lio.view.public.turn;
    const lio = host.frames.lio.decision;
    const side = lio !== null ? "lio" : "sae";
    const frame = host.frames[side];
    const decision = frame.decision;
    if (decision === null) throw new Error("no side has a decision while the game is active");
    let value: AnswerValue | null;
    if (side === "lio") {
      const legal = legalAnswers(firstDeckRuleset, host.secret.state, "lio");
      const allowed = legal.filter((a) => output.allows(a));
      if (allowed.length === 0) outcome.stuck.push(`${decision.kind} at seq ${frame.seq}`);
      value = (allowed.length > 0 ? allowed : legal)[Math.floor(random() * (allowed.length || legal.length))]!;
    } else {
      // As the app answers: the AI is asked first, then the lesson's lead card takes its place.
      const easy = easyAnswer(firstDeckRuleset, frame.view, "sae", TUTORIAL_WEIGHTS, random);
      value = rivalLeadAnswer(lesson, frame.view) ?? easy;
    }
    if (value === null) throw new Error(`no answer for ${side}'s ${decision.kind}`);
    const player = host.record.players[side];
    host = unwrap(
      hostSubmit(
        firstDeckRuleset,
        host.record,
        host.secret,
        { player, expectedSeq: host.record.seq, decisionId: decision.id, value },
        0,
      ),
    );
    output = stepTutorial(runner, host.frames.lio);
  }
  expect(host.record.status.kind, "the game ends").toBe("over");
  // A free game ends at Era 1's scoring, so the lesson's last words show on the final frame (owner, #701: "Show it at
  // game end"), and the coaching ends in it.
  expect(output.coachingOver, "the coaching ends once the game is over").toBe(true);
  note();
  if (edition === "free") outcome.coachingOverTurn ??= host.frames.lio.view.public.turn;
  outcome.finalTurn = host.frames.lio.view.public.turn;
  return outcome;
}

describe("every bundled tutorial lesson plays to the end (#640)", () => {
  for (const lesson of TUTORIAL_LESSONS) {
    for (const edition of EDITIONS) {
      it(
        `${lesson.id}, ${edition} edition: every step allows a legal answer, the coaching ends, then the game ends`,
        () => {
          for (const seed of SEEDS) {
            const outcome = playLesson(lesson, edition, seed);
            expect(outcome.stuck, `seed ${seed}: a step allowed no legal answer`).toEqual([]);
            // A step's words are filled from the live game (#699), so each step is named by chapter and index.
            const steps = lesson.chapters.flatMap((chapter) => chapter.steps.map((_, i) => `${chapter.id}/${i}`));
            expect([...outcome.shown].toSorted(), `seed ${seed}: every step's words show`).toEqual(steps.toSorted());
            // Turn 2 starts with the first tips whatever the play; the others wait for their moment, and are the lesson's.
            const tips = lesson.after?.tips.map((t) => t.id) ?? [];
            expect([...outcome.tips].slice(0, 2), `seed ${seed}: the first tips show`).toEqual(tips.slice(0, 2));
            expect(tips).toEqual(expect.arrayContaining([...outcome.tips]));
            const unfilled = [...outcome.lines].filter((line) => /[{}]/.test(line));
            expect(unfilled, `seed ${seed}: every slot is filled`).toEqual([]);
            // A step that says several lines shows them joined by a blank line (#701).
            const written = lesson.chapters.flatMap((c) =>
              c.steps.filter((st) => !st.variants).map((st) => [st.say].flat().join("\n\n")),
            );
            for (const text of written.filter((t) => !/[{}]/.test(t)))
              expect(outcome.lines, `seed ${seed}: a line with no slots shows as written`).toContain(text);
            expect(outcome.coachingOverTurn, `seed ${seed}: the coaching ends before the game`).not.toBeNull();
            if (edition === "free") expect(outcome.finalTurn, `seed ${seed}: a free game ends on turn 3`).toBe(3);
            else expect(outcome.finalTurn, `seed ${seed}: a full game goes past turn 3`).toBeGreaterThan(3);
          }
        },
        TIME_LIMIT,
      );
    }
  }
});

/** The card SAE leads on turn 1 from `seed`, both sides answering through the opening as the Easy AI does. */
function saeLead(lesson: Lesson, seed: string, random: () => number): string {
  let host = unwrap(hostCreate(firstDeckRuleset, tutorialConfig(lesson, "full"), seed, 0));
  for (let n = 0; n < MAX_ANSWERS; n++) {
    const side = host.frames.sae.decision !== null ? "sae" : "lio";
    const frame = host.frames[side];
    const decision = frame.decision!;
    const easy = easyAnswer(firstDeckRuleset, frame.view, side, TUTORIAL_WEIGHTS, random);
    const value = (side === "sae" ? rivalLeadAnswer(lesson, frame.view) : null) ?? easy;
    if (value === null) throw new Error(`no answer for ${side}'s ${decision.kind}`);
    if (side === "sae" && value.kind === "chooseCard") return value.card;
    const player = host.record.players[side];
    const submission = { player, expectedSeq: host.record.seq, decisionId: decision.id, value };
    host = unwrap(hostSubmit(firstDeckRuleset, host.record, host.secret, submission, 0));
  }
  throw new Error("SAE never led a card");
}

describe("SAE leads Handover of Hong Kong because the lesson says so (#1106)", () => {
  const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
  const HONG_KONG = "e1-sae-002";
  /**
   * The lesson with two of SAE's cards swapped for stronger ones, which chance alone would often lead instead. SAE's own
   * hand has two Ops 3 cards already; this adds the third.
   */
  const swaps: Record<string, string> = { "e1-sae-005": "e1-sae-007", "e1-neu-003": "e1-sae-014" };
  const strongerHand: Lesson = { ...lesson, deckTop: lesson.deckTop.map((card) => swaps[card] ?? card) };

  it.each([
    ["today's hand", lesson],
    ["a hand with three Ops 3 cards", strongerHand],
  ])(
    "with %s, from every seed tried",
    (_, dealt) => {
      const random = seededRandom(AI_SEED);
      const leads = Array.from({ length: 100 }, (__, i) => saeLead(dealt, `lead-${i}`, random));
      expect(leads.filter((card) => card !== HONG_KONG)).toEqual([]);
    },
    TIME_LIMIT,
  );
});
