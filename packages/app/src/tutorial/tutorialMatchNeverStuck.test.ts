// The never-stuck rule (#641) where the app uses it, inside a whole tutorial match (#855): a coach step that allows
// only an answer the rules refuse right now lets any legal answer through; a step with a legal allowed answer still
// refuses the others. The lesson fixtures are made here from the placeholder lesson, never in packages/content.
//
// The fixture step is on LIO's action menu (chooseAction). It names an action that takes no country together with a
// country the menu lists for interventions: the menu offers both, yet no answer the rules give has both.
import { TUTORIAL_LESSONS, type Frame, type Lesson } from "@terminal-dusk/host";
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstOrBid } from "../test/openingBid.ts";
import { createTutorialMatch, type TutorialMatch } from "./tutorialMatch.ts";

const clock = (): number => 1_700_000_000_000;
const placeholder = TUTORIAL_LESSONS.find((l) => l.id === "placeholder")!;
type Menu = { actions: string[]; targets: string[] };
type Matcher = NonNullable<Lesson["chapters"][number]["steps"][number]["allow"]>[number];
type Run = { match: TutorialMatch; latest: () => Frame };

function make(lesson: Lesson): TutorialMatch {
  const made = createTutorialMatch(lesson, "full", "tutorial-match-1", clock);
  if (!made.ok) throw new Error(made.error.code);
  return made.value;
}

/**
 * Plays `match`, each side taking a card play for points when it can and its first legal answer otherwise (LIO only an
 * answer the coaching allows), until LIO has an action menu.
 */
async function untilLioHasMenu(match: TutorialMatch): Promise<Run> {
  const latest = {} as Record<Side, Frame>;
  for (const side of ["lio", "sae"] as const) match.transportFor(side).subscribe((f) => (latest[side] = f));
  for (let n = 0; n < 200; n++) {
    if (latest.lio?.decision?.kind === "chooseAction") return { match, latest: () => latest.lio };
    const side: Side = latest.lio?.decision != null ? "lio" : "sae";
    const frame = latest[side]!;
    const legal = match.legalAnswers(side).filter((a) => side === "sae" || match.coaching().allows(a));
    const value = legal.find((a) => a.kind === "playCardAs" && a.as === "points") ?? firstOrBid(side, legal)!;
    const sent = await match
      .transportFor(side)
      .submit({ decisionId: frame.decision!.id, expectedSeq: frame.seq, value });
    if (!sent.ok) throw new Error(sent.error.code);
  }
  throw new Error("LIO never had an action menu");
}

/** The placeholder lesson with a coach step on LIO's action menu allowing only `matcher`. */
function onlyOnMenu(matcher: Matcher): Lesson {
  const lesson = structuredClone(placeholder);
  const step = lesson.chapters[0]!.steps[0]!;
  step.when = { decision: "chooseAction", side: "lio" };
  step.allow = [matcher];
  return lesson;
}

/** LIO's menu in the placeholder game, and an action on it that takes no country. */
async function menu(): Promise<{ options: Menu; plain: string }> {
  const run = await untilLioHasMenu(make(onlyOnMenu({ kind: "chooseAction" })));
  const options = run.latest().decision!.options as Menu;
  const plain = options.actions.find((a) => a !== "intervene");
  if (plain === undefined || options.targets.length === 0) throw new Error("the menu has no such action or country");
  return { options, plain };
}

describe("the tutorial's never-stuck rule inside a whole match (#855)", () => {
  it("lets a legal answer the step does not name through, and the match moves on, when the step allows no legal answer", async () => {
    const { options, plain } = await menu();
    const impossible: Matcher = { kind: "chooseAction", action: plain as never, country: options.targets[0]! };
    const { match, latest } = await untilLioHasMenu(make(onlyOnMenu(impossible)));
    const before = latest();
    const legal = match.legalAnswers("lio");
    expect(legal.length).toBeGreaterThan(0);
    const named = (a: AnswerValue): boolean => {
      const answer = a as { action?: string; country?: string };
      return answer.action === impossible.action && answer.country === impossible.country;
    };
    expect(legal.some(named), "the step's one answer is not one the rules give").toBe(false);
    expect(
      legal.every((a) => match.coaching().allows(a)),
      "every legal answer is open",
    ).toBe(true);
    const sent = await match
      .transportFor("lio")
      .submit({ decisionId: before.decision!.id, expectedSeq: before.seq, value: legal[0]! });
    expect(sent).toEqual({ ok: true });
    expect(latest().seq).toBeGreaterThan(before.seq);
  });

  it("still refuses a legal answer the step does not allow, with notInLesson, when the step allows a legal one", async () => {
    const { options, plain } = await menu();
    const { match, latest } = await untilLioHasMenu(make(onlyOnMenu({ kind: "chooseAction", action: plain as never })));
    const before = latest();
    const other = match.legalAnswers("lio").find((a) => (a as { action?: string }).action !== plain);
    expect(other, `the menu offers another answer than ${plain} (${options.actions.join(", ")})`).toBeDefined();
    const refused = await match
      .transportFor("lio")
      .submit({ decisionId: before.decision!.id, expectedSeq: before.seq, value: other! });
    expect(refused).toEqual({ ok: false, error: { code: "notInLesson" } });
    expect(latest()).toBe(before);
  });
});
