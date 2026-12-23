// The coach when Escalation leaves no country open to an intervention or a realignment: it asks for placing influence
// instead of an action the game does not offer (owner, 23 Dec 2026; docs/design/tutorial.md, "Coaching words").
import { TUTORIAL_LESSONS } from "@terminal-dusk/content";
import type { Decision, DecisionOptions, PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset } from "../firstDeck.ts";
import { playLesson } from "../test/playLesson.ts";
import { learnerFrames } from "../test/tutorialGame.ts";
import type { Frame } from "../types.ts";
import { fillLine } from "./fill.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game")!;
const start = learnerFrames().next().value!;
const withPublic = (f: Frame, change: Partial<PublicState>): Frame => ({
  ...f,
  view: { ...f.view, public: { ...f.view.public, ...change } },
});
const saeOnlyIn = (f: Frame, countries: readonly string[]) =>
  f.view.public.influence!.map((e) => ({ ...e, sae: countries.includes(e.country) ? 2 : 0 }));

describe("the noOpenTarget condition", () => {
  const line = {
    say: "Open.",
    variants: [{ if: [{ kind: "noOpenTarget" as const, side: "lio" as const }], say: "None." }],
  };
  const said = (escalation: number, countries: readonly string[]) =>
    fillLine(line, withPublic(start, { escalation, influence: saeOnlyIn(start, countries) }), firstDeckRuleset).text;

  it("holds once Escalation has closed every region where the rival has influence", () => {
    expect(said(2, ["belarus"])).toBe("Open.");
    expect(said(3, ["belarus"])).toBe("None.");
    expect(said(3, ["belarus", "north-korea"])).toBe("Open.");
    expect(said(4, ["belarus", "north-korea"])).toBe("None.");
    expect(said(6, ["belarus", "cuba"])).toBe("Open.");
  });

  it("holds when the rival has no influence anywhere, and ignores the side's own", () => {
    expect(said(0, [])).toBe("None.");
  });
});

/** `d` as the engine offers it with no target: neither an intervention nor a realignment. */
const withoutTargets = (d: Decision | null): Decision | null => {
  if (d?.kind !== "chooseAction" || !("actions" in d.options)) return d;
  const actions = d.options.actions.filter((a) => a !== "intervene" && a !== "realign");
  return { ...d, options: { ...d.options, actions, targets: [] } as DecisionOptions };
};
/** From LIO's second play of turn 1, the learner sees Escalation 5 and SAE's influence only in Belarus, closed since 3. */
const closed = (f: Frame): Frame =>
  f.view.public.opening !== undefined
    ? f
    : {
        ...withPublic(f, { escalation: 5, influence: saeOnlyIn(f, ["belarus"]) }),
        decision: withoutTargets(f.decision),
      };

describe("the first-game lesson with no country open", () => {
  const game = playLesson(lesson, undefined, closed);
  const text = (step: string) => game.lines.find((l) => l.step === step)!.text;

  it("never asks for an intervention or a realignment, and says to place influence at each step that would", () => {
    for (const step of ["rival-cards/0", "rival-cards/2", "intervene/1", "intervene/2"])
      expect(text(step), step).toMatch(/open to interventions now, so .*place influence instead\./);
    for (const step of ["escalation-realign/0", "escalation-realign/1"])
      expect(text(step), step).toMatch(/open to realignments now, so .*place influence instead\./);
    for (const { text: words } of game.lines)
      expect(words).not.toMatch(/use it to intervene|points and (intervene|realign)/);
  });

  it("allows placing only at the action menu of chapters 3, 4 and 5", () => {
    for (const step of ["rival-cards/2", "intervene/2", "escalation-realign/1"]) {
      const menu = game.asked.find((a) => a.step === step && a.decision === "chooseAction")!;
      expect(menu.allowed, step).toEqual(["chooseAction place"]);
      expect(menu.legal.length, step).toBeGreaterThan(1);
    }
  });

  it("goes on through every later chapter to the lesson's end", () => {
    const chapters = game.lines.map((l) => l.step.split("/")[0]);
    expect([...new Set(chapters)].slice(-4)).toEqual(["intervene", "escalation-realign", "tech-race", "scoring"]);
    expect(game.over).toBe(true);
  });
});
