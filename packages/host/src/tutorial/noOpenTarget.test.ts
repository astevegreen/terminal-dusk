// The coach when Escalation leaves no country open to an intervention or a realignment: it asks for placing influence
// instead of an action the game does not offer (owner, 23 Dec 2026; docs/design/tutorial.md, "Turn 1: nine boxes").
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

  it("asks for placing influence instead of an intervention, and allows placing only", () => {
    expect(game.lines.find((l) => l.step === "intervene/0")!.text).toBe(
      "No country is open to interventions now, so place influence instead.",
    );
    const menu = game.asked.find((a) => a.step === "intervene/0" && a.decision === "chooseAction")!;
    expect(menu.allowed).toEqual(["chooseAction place"]);
    expect(menu.legal.length).toBeGreaterThan(1);
  });

  it("gives no tip on realigning, nor on Credibility, which excuses a side with no target", () => {
    const ids = game.tips.map((t) => t.id);
    expect(ids).not.toContain("realign");
    expect(ids).not.toContain("credibility");
  });

  it("goes on through the tips to the lesson's end", () => {
    expect(game.tips.map((t) => t.id)).toContain("regions");
    expect(game.over).toBe(true);
  });
});
