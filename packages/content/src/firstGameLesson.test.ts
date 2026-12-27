// The real tutorial lesson (owner, 24 Dec 2026) against docs/design/tutorial.md: its first cards, and every line of
// its boxes and tips word for word, with its slots filled from the design doc's own example numbers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Lesson } from "../schema/tutorial.ts";
import { splitLine } from "../schema/tutorialLines.ts";
import { TUTORIAL_LESSONS } from "./tutorialLessons.ts";

const doc = readFileSync(new URL("../../../docs/design/tutorial.md", import.meta.url), "utf8").replace(/\s+/g, " ");

/** The part of the design doc between two headings, with its line breaks joined. */
const section = (from: string, to: string): string => {
  const start = doc.indexOf(from);
  const end = doc.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`The design doc has no section "${from}".`);
  return doc.slice(start, end);
};
/** Every line of coaching in `text`, in order: a list item that is one quoted text, bar its "Why?". */
const quotes = (text: string): string[] => [...text.matchAll(/- (?:Why\? )?"([^"]+)"/g)].map((m) => m[1]!);

/** The design doc's own example numbers and places for each slot the lesson uses. */
const EXAMPLE: Record<string, string> = {
  "eventPoints:e1-lio-001": "1",
  "influenceIn:lio": "Taiwan",
  "homeNeighbours:lio": "Mexico, Cuba, Canada",
  "cardPoints:e1-lio-004": "4",
  "inReachNeeds:mexico": "2",
  "inReachCountry:mexico": "Mexico",
  "pointsBefore:e1-sae-001": "2",
  "pointsAfter:e1-sae-001": "3",
  "modifierTakesOff:e1-neu-009": "1",
  "credibilityOwed:lio": "2",
  "escalation:": "3",
  "closedRegions:": "Eastern Europe and Central Asia",
};
/** Box 8's points with another card's modifier in force: that card, then the numbers before and after the event. */
const IN_FORCE: Record<string, Record<string, string>> = {
  "e1-neu-009": { ...EXAMPLE, "pointsBefore:e1-sae-001": "1", "pointsAfter:e1-sae-001": "2" },
  "e1-neu-007": { ...EXAMPLE, "pointsBefore:e1-sae-001": "3", "pointsAfter:e1-sae-001": "4" },
};

/** `line` with each slot filled from `values`, and "point" after 1 or "points" otherwise, as the host fills it. */
const fill = (line: string, values: Record<string, string> = EXAMPLE): string => {
  const split = splitLine(line);
  if ("error" in split) throw new Error(split.error);
  let previous = "";
  return split.pieces
    .map((p) => {
      const value = "slot" in p ? values[`${p.slot}:${p.arg}`] : undefined;
      if ("slot" in p && value === undefined) throw new Error(`No example value for {${p.slot}:${p.arg}}.`);
      const text = "slot" in p ? value! : p.text;
      const plural = previous === "1" ? " point" : " points";
      const shown = /^\d+$/.test(previous) ? text.replace(/^ points?\b/, plural) : text;
      previous = shown;
      return shown;
    })
    .join("");
};

type Words = { say: string | readonly string[]; why?: string | readonly string[] };
/** What `words` says, then what its "Why?" says, one line at a time. */
const linesOf = ({ say, why = [] }: Words): string[] => [say, why].flat();
const wordCount = (text: string): number => text.split(/\s+/).length;

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const steps = lesson.chapters.flatMap((c) => c.steps);
const { tips, ends } = lesson.after!;
const step = (chapter: string, index = 0) => lesson.chapters.find((c) => c.id === chapter)!.steps[index]!;
const variants = steps.flatMap((s) => s.variants ?? []);

describe("the first-game lesson's place among the bundled lessons (#700, #701)", () => {
  it("comes first, so the app plays it, and is not marked placeholder", () => {
    expect(TUTORIAL_LESSONS.map((l) => l.id)).toEqual(["first-game", "placeholder"]);
    expect(lesson.placeholder).toBe(false);
    expect(lesson.title).toBe("Your first game");
  });
});

describe("its first cards", () => {
  it("are the 16 cards of 'Cards dealt first', in that order", () => {
    const dealt = section("## Cards dealt first", "## Coaching words");
    const cards = [...dealt.matchAll(/e1-(?:lio|sae|neu)-\d{3}/g)].map((m) => m[0]);
    expect(cards).toHaveLength(16);
    expect(lesson.deckTop).toEqual(cards);
  });
});

describe("its words", () => {
  it("are the design doc's nine boxes, in order, by title", () => {
    const boxes = section("### Turn 1: nine boxes", "### When the game differs");
    const titles = [...boxes.matchAll(/\*\*\d\. ([^*]+)\*\*/g)].map((m) => m[1]);
    expect(titles).toHaveLength(9);
    expect(lesson.chapters.map((c) => c.title)).toEqual(titles);
  });

  it("are every quoted line of the boxes, word for word with the doc's example numbers", () => {
    const quoted = quotes(section("### Turn 1: nine boxes", "### When the game differs"));
    expect(steps.flatMap(linesOf).map((l) => fill(l))).toEqual(quoted);
  });

  it("are every quoted line of the tips, then the scoring's, word for word", () => {
    const quoted = quotes(section("### Tips", "### The end line"));
    expect([...tips.flatMap(linesOf), ends.say].map((l) => fill(l))).toEqual(quoted);
  });

  it("change only as the doc says when the game differs", () => {
    const changed = quotes(section("### When the game differs", "### Tips"));
    const usual = new Set(steps.flatMap(linesOf).map((l) => fill(l)));
    const values = (v: (typeof variants)[number]) =>
      v.if.flatMap((c) => (c.kind === "modifierInForce" ? [IN_FORCE[c.card]!] : []))[0] ?? EXAMPLE;
    const said = variants.flatMap((v) => linesOf(v).map((l) => fill(l, values(v))));
    expect(said.filter((l) => !usual.has(l))).toEqual(changed);
  });

  it("have the doc's own lines for the open List, which never speak of what only the drawn map shows", () => {
    const quoted = quotes(section("### With the List open", "## How we know it works"));
    const inList = [...steps, ...variants].flatMap((s) => (s.inList === undefined ? [] : linesOf(s.inList)));
    expect([...new Set(inList.map((l) => fill(l)))]).toEqual(quoted);
    for (const line of inList) expect(line).not.toMatch(/glow|yellow|middle number/i);
    // Every step that speaks of the drawn map has them.
    const drawn = [...steps, ...variants].filter((s) => /glowing|yellow|middle number/i.test(linesOf(s).join(" ")));
    expect(drawn.length).toBeGreaterThan(0);
    for (const s of drawn) expect(s.inList, linesOf(s)[0]).toBeDefined();
  });

  it("take 25 words at most in each box and tip, whatever the game (owner, 24 Dec 2026)", () => {
    const inList = [...steps, ...variants].flatMap((s) => s.inList ?? []);
    for (const { say } of [...steps, ...variants, ...tips, ends, ...inList]) {
      expect(typeof say, String(say)).toBe("string");
      expect(wordCount(fill(say as string)), say as string).toBeLessThanOrEqual(25);
    }
  });

  it("name no chapter, which no box or tip numbers", () => {
    for (const line of [...steps, ...variants, ...tips].flatMap(linesOf)) expect(line).not.toMatch(/chapter/i);
  });

  it("fill every number and place that depends on the game from it", () => {
    expect(step("event").say).toContain("{eventPoints:e1-lio-001}");
    expect(step("points").say).toContain("{cardPoints:e1-lio-004}");
    expect(step("points", 1)).toMatchObject({ live: true, piece: { inReach: "mexico" } });
    for (const slot of ["{inReachNeeds:mexico}", "{inReachCountry:mexico}"])
      expect(step("points", 1).say).toContain(slot);
    for (const slot of ["{pointsBefore:e1-sae-001}", "{pointsAfter:e1-sae-001}"])
      expect(step("order").say).toContain(slot);
  });

  it("fill every place and number behind Why? that depends on the game from it", () => {
    const [usual, ...others] = [step("event"), ...step("event").variants!].map((w) => [w.why ?? []].flat().join(" "));
    expect(usual).toContain("({influenceIn:lio})");
    for (const why of [usual, ...others]) expect(why).toContain("({homeNeighbours:lio})");
    const order = [step("order"), ...step("order").variants!].map((w) => [w.why ?? []].flat().join(" "));
    for (const why of order)
      for (const slot of ["{pointsBefore:e1-sae-001}", "{pointsAfter:e1-sae-001}"]) expect(why).toContain(slot);
    const reduced = order.filter((why) => why.includes("Srebrenica and Dayton"));
    expect(reduced.length).toBeGreaterThan(0);
    for (const why of reduced) expect(why).toContain("minus {modifierTakesOff:e1-neu-009} from Srebrenica and Dayton");
  });

  it("explain box 8 for each card SAE can play that changes its sum, and never that the order makes no difference", () => {
    const versions = step("order").variants!;
    expect(versions.map((v) => v.if)).toEqual([
      [{ kind: "modifierInForce", card: "e1-neu-009" }],
      [{ kind: "modifierInForce", card: "e1-neu-007" }],
    ]);
    expect([versions[1]!.why].flat()[0]).toContain("plus 1 from First Crew on the ISS");
    expect([...steps, ...variants].flatMap(linesOf).join(" ")).not.toContain("no difference");
  });
});

describe("what it teaches", () => {
  it("tells everybody the game runs to 2025, and nobody that it ends after Era 1 (owner, 27 Dec 2026)", () => {
    expect([step("goal").why].flat()[1]).toContain("after 2025 scores");
    expect(step("goal").variants).toBeUndefined();
    const all = [...steps, ...variants, ...tips].flatMap(linesOf).join(" ");
    for (const old of ["ends after Era 1", "The full game", "free game"]) expect(all).not.toContain(old);
    expect(variants.flatMap((v) => v.if).filter((c) => c.kind === "oneEraGame")).toEqual([]);
  });

  it("says at the bid that the card bid sits out until its deck reshuffles (owner, 19 Dec 2026)", () => {
    expect(step("bid").why).toContain("The card you bid is out until that deck reshuffles.");
  });

  it("says nothing of a head start: the track starts even (owner, 19 Dec 2026)", () => {
    const all = [...steps, ...variants, ...tips].flatMap(linesOf).join(" ");
    for (const old of ["7 steps towards SAE", "SAE +7", "to even the game"]) expect(all).not.toContain(old);
  });

  it("gives Credibility's full rule behind Why?: the turn's highest Escalation, and both excuses (#1152, #1154)", () => {
    const rule = tips.find((t) => t.id === "credibility")!.why as string;
    expect(rule).toContain("2 if the turn's highest Escalation was 0 to 4");
    expect(rule).toContain("none if it reached 5 or 6, even if it fell back");
    expect(rule).toContain("unless it had no target all turn or the game played for it");
    expect(step("intervene").why).toContain(rule);
  });

  it("explains how regions score in turn 2, before the turn that Era 1 scores in (turn 3)", () => {
    const regions = tips.find((t) => t.id === "regions")!;
    expect(regions.when).toEqual({ decision: "chooseCard", side: "lio", turn: 2 });
    expect(regions.why).toContain("At the end of turn 3, Era 1 is over, and every region scores in turn.");
  });

  it("limits answers in turn 1 only: from turn 2 every card and action is open (owner, 24 Dec 2026)", () => {
    expect(lesson.after!.from).toEqual({ decision: "chooseCard", side: "lio", turn: 2 });
    for (const s of steps) if (s.allow !== undefined) expect(s.when).toMatchObject({ turn: 1 });
  });

  it("asks for an influence play instead when no country is open to an intervention (owner, 23 Dec 2026)", () => {
    expect(step("intervene").allow).toEqual([{ kind: "chooseAction", action: "intervene" }]);
    expect(step("intervene").variants).toMatchObject([
      { if: [{ kind: "noOpenTarget", side: "lio" }], allow: [{ kind: "chooseAction", action: "place" }] },
    ]);
  });
});
