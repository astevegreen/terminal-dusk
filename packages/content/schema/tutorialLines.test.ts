// Tutorial lines with live slots, variants and tips (#698; docs/design/tutorial.md, "Coaching words").
import { describe, expect, it } from "vitest";
import * as content from "../src/index.ts";
import { lessonSchema } from "./tutorial.ts";
import { CONDITIONS, SAY_MAX, SLOTS, splitLine } from "./tutorialLines.ts";

const base = {
  id: "lesson-1",
  title: "Your first game",
  placeholder: true,
  deckTop: ["e1-lio-001", "e1-sae-001"],
  chapters: [
    { id: "ch1", title: "Opening", steps: [{ when: { start: true }, say: "Welcome." }] },
    { id: "ch7", title: "Abilities", steps: [{ when: { start: true }, say: "Abilities." }] },
  ],
};
type Step = Record<string, unknown>;
const withStep = (step: Step) => ({ ...base, chapters: [{ ...base.chapters[0], steps: [step] }, base.chapters[1]] });
const withTips = (tips: unknown[]) => ({
  ...base,
  after: { from: { decision: "chooseCard", turn: 2 }, tips, ends: { when: { event: "regionScored" }, say: "Done." } },
});
const passes = (data: unknown) => lessonSchema.safeParse(data).success;
const says = (say: string) => passes(withStep({ when: { start: true }, say }));

const chapter1 =
  "You can place where you already have influence ({influenceIn:lio}), next to it, or next to the United States " +
  "({homeNeighbours:lio}).";
const noInfluence = "You can place next to the United States ({homeNeighbours:lio}).";
const chapter6 = "Play Second Chechen War, SAE's card, on the tech race. It costs {techRaceCost:lio}.";
const cantPay =
  "Your {cardPoints:e1-sae-001} point can't pay this step's cost of {techRaceCost:lio} this turn. Play it for its " +
  "points and place influence instead.";

describe("a coaching line's slots", () => {
  it("passes a line with slots and a variant", () => {
    const variant = { if: [{ kind: "noInfluence", side: "lio" }], say: noInfluence };
    expect(passes(withStep({ when: { start: true }, say: chapter1, variants: [variant] }))).toBe(true);
  });

  it("covers every live number and place the design names", () => {
    expect(Object.keys(SLOTS).sort()).toEqual(
      [
        "cardPoints",
        "eventPoints",
        "homeNeighbours",
        "influenceIn",
        "modifierTakesOff",
        "pointsAfter",
        "pointsBefore",
        "techRaceCost",
        "belowDraw",
        "aboveDraw",
        "interveneExample",
        "inReachCountry",
        "inReachNeeds",
        "escalation",
        "closedRegions",
        "credibilityOwed",
      ].sort(),
    );
    const args = { card: ":e1-sae-001", side: ":lio", country: ":mexico", none: "" };
    for (const [slot, arg] of Object.entries(SLOTS)) expect(says(`It is {${slot}${args[arg]}}.`), slot).toBe(true);
  });

  it("fails an unknown slot, as content:check does", () => {
    expect(says("You have {score:lio} points.")).toBe(false);
    expect(content.lessonSchema.safeParse(withStep({ when: { start: true }, say: "{nope}" })).success).toBe(false);
  });

  it("fails a slot whose card or side is wrong or missing", () => {
    expect(says("{cardPoints}")).toBe(false);
    expect(says("{cardPoints:e2-lio-001}")).toBe(false);
    expect(says("{cardPoints:lio}")).toBe(false);
    expect(says("{influenceIn:usa}")).toBe(false);
    expect(says("{influenceIn}")).toBe(false);
    expect(says("{techRaceCost:e1-lio-001}")).toBe(false);
    expect(says("{inReachNeeds}")).toBe(false);
    expect(says("{escalation:lio}")).toBe(false);
  });

  it("belowDraw names an Era 1 card, never a side or a later card (chapter 4, #700)", () => {
    expect(says("a result {belowDraw:e1-lio-006} below your draw")).toBe(true);
    expect(says("{belowDraw:lio}")).toBe(false);
    expect(says("{belowDraw:e2-lio-001}")).toBe(false);
    expect(says("{belowDraw}")).toBe(false);
  });

  it("fails a brace that opens or closes no slot", () => {
    for (const line of ["a { b", "a } b", "{}", "{:lio}", "{a{b}}"]) expect(says(line), line).toBe(false);
  });

  it("cuts a line into its text and slots for the host to fill", () => {
    expect(splitLine("Mexico ({homeNeighbours:lio}) costs {techRaceCost:lio}.")).toEqual({
      pieces: [
        { text: "Mexico (" },
        { slot: "homeNeighbours", arg: "lio" },
        { text: ") costs " },
        { slot: "techRaceCost", arg: "lio" },
        { text: "." },
      ],
    });
    expect(content.splitLine("No slots.")).toEqual({ pieces: [{ text: "No slots." }] });
  });
});

describe("a step that says several lines (Decision (architect), #701)", () => {
  const sayList = (say: unknown) => passes(withStep({ when: { start: true }, say }));

  it("passes a list of lines, each checked as a line, in a step or a variant", () => {
    expect(sayList(["Fine.", "The tech race costs {techRaceCost:lio}."])).toBe(true);
    const variant = { if: [{ kind: "noInfluence", side: "lio" }], say: ["One.", "Two."] };
    expect(passes(withStep({ when: { start: true }, say: "x", variants: [variant] }))).toBe(true);
  });

  it("fails an empty list, or a list with an unknown slot, an empty line or too much text", () => {
    expect(sayList([])).toBe(false);
    expect(sayList(["Fine.", "{score:lio}"])).toBe(false);
    expect(sayList(["Fine.", ""])).toBe(false);
    expect(sayList(["Fine.", "a".repeat(SAY_MAX + 1)])).toBe(false);
  });

  it("keeps a tip to one line, though its Why? may have several", () => {
    const tip = { id: "t", when: { event: "abilityBonus" }, say: "One.", why: ["One.", "Two."] };
    expect(passes(withTips([tip]))).toBe(true);
    expect(passes(withTips([{ ...tip, say: ["One.", "Two."] }]))).toBe(false);
  });
});

describe("an allow that names where a rival card's event goes (#701)", () => {
  const allow = (m: Record<string, unknown>) => passes(withStep({ when: { start: true }, say: "x", allow: [m] }));
  it("passes before or after, and fails anything else", () => {
    expect(allow({ kind: "rivalEventOrder", event: "after" })).toBe(true);
    expect(allow({ kind: "rivalEventOrder", event: "before" })).toBe(true);
    expect(allow({ kind: "rivalEventOrder", event: "never" })).toBe(false);
  });
});

describe("a step's variants", () => {
  const step = { when: { decision: "playCardAs", side: "lio" }, say: chapter6 };
  const below = { kind: "pointsBelowTechRaceCost", card: "e1-sae-001", side: "lio" };

  it("passes a coach variant with its own allow", () => {
    const allow = [{ kind: "playCardAs", card: "e1-sae-001", as: "points" }, { kind: "placeInfluence" }];
    expect(passes(withStep({ ...step, variants: [{ if: [below], say: cantPay, allow }] }))).toBe(true);
  });

  it("covers every condition the design names, alone or together", () => {
    expect([...CONDITIONS].sort()).toEqual(
      [
        "modifierInForce",
        "noInfluence",
        "noOpenTarget",
        "pointsBeforeEqualsAfter",
        "pointsBelowTechRaceCost",
        "resultBelowDraw",
        "resultAboveDraw",
        "onePoint",
        "gameOver",
        "oneEraGame",
        "nothingInReach",
        "offers",
        "regionClosed",
        "crisisNext",
        "lastPlay",
        "credibilityOwed",
      ].sort(),
    );
    const both = [
      { kind: "modifierInForce", card: "e1-sae-001" },
      { kind: "pointsBeforeEqualsAfter", card: "e1-sae-001" },
    ];
    expect(
      passes(
        withStep({
          ...step,
          variants: [
            { if: both, say: "Both." },
            { if: [below], say: "Below." },
          ],
        }),
      ),
    ).toBe(true);
  });

  it("fails an unknown condition, or a condition missing its card or side", () => {
    expect(passes(withStep({ ...step, variants: [{ if: [{ kind: "rainy" }], say: "x" }] }))).toBe(false);
    expect(passes(withStep({ ...step, variants: [{ if: [{ kind: "noInfluence" }], say: "x" }] }))).toBe(false);
    const noSide = { kind: "pointsBelowTechRaceCost", card: "e1-sae-001" };
    expect(passes(withStep({ ...step, variants: [{ if: [noSide], say: "x" }] }))).toBe(false);
    expect(passes(withStep({ ...step, variants: [{ if: [], say: "x" }] }))).toBe(false);
  });

  it("resultBelowDraw names one Era 1 card and nothing else (chapter 4, #700)", () => {
    const variant = (c: Record<string, unknown>) => withStep({ ...step, variants: [{ if: [c], say: "x" }] });
    expect(passes(variant({ kind: "resultBelowDraw", card: "e1-lio-006" }))).toBe(true);
    expect(passes(variant({ kind: "resultBelowDraw" }))).toBe(false);
    expect(passes(variant({ kind: "resultBelowDraw", card: "e2-lio-001" }))).toBe(false);
    expect(passes(variant({ kind: "resultBelowDraw", card: "e1-lio-006", side: "lio" }))).toBe(false);
  });

  it("fails a variant with no text, too much text, or an unknown slot", () => {
    expect(passes(withStep({ ...step, variants: [{ if: [below] }] }))).toBe(false);
    expect(passes(withStep({ ...step, variants: [{ if: [below], say: "" }] }))).toBe(false);
    expect(passes(withStep({ ...step, variants: [{ if: [below], say: "a".repeat(SAY_MAX + 1) }] }))).toBe(false);
    expect(passes(withStep({ ...step, variants: [{ if: [below], say: "a".repeat(SAY_MAX) }] }))).toBe(true);
    expect(passes(withStep({ ...step, variants: [{ if: [below], say: "{nope}" }] }))).toBe(false);
  });

  it("fails a hint variant with allow", () => {
    const variant = { if: [below], say: "x", allow: [{ kind: "placeInfluence" }] };
    const r = lessonSchema.safeParse(withStep({ ...step, style: "hint", variants: [variant] }));
    expect(r.success ? [] : r.error.issues.map((i) => i.path.slice(-3))).toEqual([["variants", 0, "allow"]]);
    expect(passes(withStep({ ...step, style: "hint", variants: [{ if: [below], say: "x" }] }))).toBe(true);
  });
});

describe("a lesson's tips (owner, 24 Dec 2026)", () => {
  const redraw = {
    id: "resilient",
    when: { event: "abilityRedraw", side: "lio" },
    say: "Resilient institutions set your 1 aside, and you drew again.",
  };
  const bonus = { id: "unified", when: { event: "abilityBonus" }, say: "Unified command." };

  it("passes valid tips, at an event or a decision, with conditions, a piece and an until", () => {
    expect(passes(withTips([redraw, bonus]))).toBe(true);
    const full = {
      ...redraw,
      when: { decision: "playCardAs", side: "lio" },
      if: [{ kind: "lastPlay", side: "lio" }],
      piece: "status",
      until: { event: "cardPlayed", side: "sae" },
    };
    expect(passes(withTips([full]))).toBe(true);
  });

  it("fails two tips of the same id, by which the game remembers that one has shown", () => {
    const r = lessonSchema.safeParse(withTips([redraw, { ...bonus, id: "resilient" }]));
    expect(r.success ? [] : r.error.issues.map((i) => i.path)).toEqual([["after", "tips", 1, "id"]]);
  });

  it("fails a tip with no text, an unknown slot, allow, a piece that follows the points, or an unknown trigger", () => {
    expect(passes(withTips([{ ...redraw, say: "" }]))).toBe(false);
    expect(passes(withTips([{ ...redraw, say: "{nope}" }]))).toBe(false);
    expect(passes(withTips([{ ...redraw, allow: [{ kind: "pass" }] }]))).toBe(false);
    expect(passes(withTips([{ ...redraw, piece: { inReach: "mexico" } }]))).toBe(false);
    expect(passes(withTips([{ ...redraw, when: { event: "somethingHappened" } }]))).toBe(false);
    expect(passes(withTips([]))).toBe(false);
  });

  it("fails a lesson with two chapters of the same id", () => {
    const r = lessonSchema.safeParse({ ...base, chapters: [base.chapters[0], { ...base.chapters[1], id: "ch1" }] });
    expect(r.success ? [] : r.error.issues.map((i) => i.path)).toEqual([["chapters", 1, "id"]]);
  });
});
