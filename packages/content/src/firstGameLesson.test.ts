// The real tutorial lesson (#700, #701) against docs/design/tutorial.md: its first cards, and every coaching
// line word for word, with its slots filled from the design doc's own example numbers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Lesson } from "../schema/tutorial.ts";
import { splitLine } from "../schema/tutorialLines.ts";
import { TUTORIAL_LESSONS } from "./tutorialLessons.ts";

const doc = readFileSync(new URL("../../../docs/design/tutorial.md", import.meta.url), "utf8")
  .replace(/\s*\n\s*/g, " ")
  .replace(/ {2,}/g, " ");

/** The part of the design doc between two headings, with its line breaks joined. */
const section = (from: string, to: string): string => {
  const start = doc.indexOf(from);
  const end = doc.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`The design doc has no section "${from}".`);
  return doc.slice(start, end);
};
/** Every "quoted" text in `text`, in order. */
const quotes = (text: string): string[] => [...text.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);

/** Whether `fragment` is in the design doc, so a variant built from it uses only approved words. */
const approved = (fragment: string): string => {
  expect(doc).toContain(fragment);
  return fragment;
};

/** The design doc's own example numbers and places for each slot these chapters use. */
const EXAMPLE: Record<string, string> = {
  "eventPoints:e1-lio-001": "1",
  "influenceIn:lio": "Taiwan",
  "homeNeighbours:lio": "Mexico, Cuba, Canada",
  "cardPoints:e1-lio-004": "4",
  "pointsBefore:e1-sae-008": "1",
  "pointsAfter:e1-sae-008": "2",
  "modifierTakesOff:e1-neu-001": "1",
  "cardPoints:e1-lio-006": "4",
  "cardPoints:e1-lio-002": "2",
  "eventPoints:e1-sae-004": "2",
  "cardPoints:e1-sae-004": "3",
  "interveneExample:lio": "a stability-2 country such as Crimea",
};

/**
 * `say` with each slot filled from `values`; a slot with no value throws; several lines are joined as the host joins them. As the host does, " point" or " points"
 * after a filled number reads "point" after 1 and "points" otherwise (owner, 27 Nov 2026, #701).
 */
const fill = (say: string | readonly string[], values: Record<string, string> = EXAMPLE): string => {
  if (typeof say !== "string") return say.map((line) => fill(line, values)).join("\n\n");
  const split = splitLine(say);
  if ("error" in split) throw new Error(split.error);
  let previous = "";
  return split.pieces
    .map((p) => {
      if (!("slot" in p)) {
        const text = /^\d+$/.test(previous)
          ? p.text.replace(/^ points?\b/, previous === "1" ? " point" : " points")
          : p.text;
        previous = text;
        return text;
      }
      const value = values[`${p.slot}:${p.arg}`];
      if (value === undefined) throw new Error(`No example value for {${p.slot}:${p.arg}}.`);
      previous = value;
      return value;
    })
    .join("");
};

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const steps = lesson.chapters.flatMap((c) => c.steps);
/** Each line a step says, a step that says several giving each in order (#701). */
const said = (say: string | readonly string[]): readonly string[] => (typeof say === "string" ? [say] : say);
const step = (chapter: string, index: number) => lesson.chapters.find((c) => c.id === chapter)!.steps[index]!;
/** A step's variants, bar the one for when no country is open, which firstGameNoTarget.test.ts checks. */
const variantSays = (chapter: string, index: number) =>
  (step(chapter, index).variants ?? []).filter((v) => v.if[0]!.kind !== "noOpenTarget").map((v) => v.say);

describe("the first-game lesson's place among the bundled lessons (#700, #701)", () => {
  it("comes first, so the app plays it, and is no longer marked placeholder now its chapters are written (#701)", () => {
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

describe("its coaching lines", () => {
  it("are the two hints before turn 1, then chapters 1-7, with the design doc's titles", () => {
    expect(lesson.chapters.map((c) => c.title)).toEqual([
      "The two sides",
      "Opening influence",
      "Lead cards and events",
      "Influence and control",
      "Rival cards",
      "Intervene and the Contingency deck",
      "Realigning",
      "The tech race",
      "Scoring, winning and the abilities",
    ]);
  });

  it("are every quoted line of chapters 1-7 and the asides, in order, word for word with the doc's example numbers", () => {
    const lines = quotes(
      section("**Before turn 1: the two sides**", "The hint stays until the first step of the next chapter shows"),
    );
    // 31 since the opening's new boxes and Escalation's split in two (owner, 23 Dec 2026).
    expect(lines).toHaveLength(31);
    const asides = (lesson.asides ?? []).map((a) => a.say);
    expect([...steps.flatMap((s) => said(s.say)), ...asides].map((l) => fill(l))).toEqual(lines);
  });

  it("chapter 3 teaches Credibility on turn 1's last play: the requirement at the turn's highest Escalation, both excuses, and to intervene (#1152, #1154)", () => {
    const line = fill(step("rival-cards", 0).say).split("\n\n")[1]!;
    expect(line).toContain("the turn's highest Escalation was 0 to 4");
    expect(line).toContain("none if it reached 5 or 6, even if it fell back");
    expect(line).toContain("unless it had no target all turn or the game played for it");
    expect(line).toContain("so use it to intervene");
    expect(line).not.toContain("while Escalation is");
    expect(fill(step("escalation-realign", 0).say)).not.toContain("Credibility");
  });

  it("the first box says a free game ends after Era 1, and is otherwise the same (owner, 23 Dec 2026)", () => {
    const base = fill(step("sides", 0).say);
    const variants = step("sides", 0).variants ?? [];
    expect(variants.map((v) => v.if)).toEqual([[{ kind: "oneEraGame" }]]);
    const free = approved("this game ends after Era 1 scores: the side the track leans towards wins.");
    expect(fill(variants[0]!.say)).toBe(base.replace("the side it leans towards after 2025 wins.", free));
    expect(fill(variants[0]!.say)).not.toBe(base);
  });

  it("chapter 1, when LIO holds no influence, drops its own-influence part as approved", () => {
    const base = fill(step("opening", 1).say);
    const own =
      "You can place where you already have influence (Taiwan), next to it, or next to the United States " +
      "(Mexico, Cuba, Canada).";
    const expected = base.replace(own, approved("You can place next to the United States (Mexico, Cuba, Canada)."));
    expect(expected).not.toBe(base);
    expect(variantSays("opening", 1).map((s) => fill(s))).toEqual([expected]);
  });

  it("chapter 1 shows SAE's event line together with Maastricht's, so it stays until LIO's next play (owner)", () => {
    approved("SAE's event line stays until LIO's next play");
    expect(lesson.chapters.find((c) => c.id === "opening")!.steps).toHaveLength(2);
    const says = [step("opening", 1).say, ...variantSays("opening", 1)];
    for (const say of says) expect(fill(say).split("\n\n")[0]).toMatch(/^SAE picked Handover of Hong Kong\./);
    expect(step("opening", 1)).toMatchObject({ until: { decision: "playCardAs", side: "lio", turn: 1 } });
  });

  it('chapter 7 ends a free game, which is over by then, with "That\'s the coaching." (owner)', () => {
    const own = fill(step("scoring", 0).say).split("\n\n");
    expect(own[2]).toBe("That's the coaching. From here it's a normal game.");
    const variants = step("scoring", 0).variants ?? [];
    expect(variants.map((v) => v.if)).toEqual([[{ kind: "gameOver" }]]);
    const free = fill(variants[0]!.say).split("\n\n");
    expect(free).toEqual([
      approved(
        "You win at once by reaching your end of the track. Otherwise, this game ends after Era 1 scores: the side the track leans towards wins. If it's even, the side ahead on the tech race wins, and if that's even too, it's a draw. The full game runs to 2025.",
      ),
      own[1],
      approved("That's the coaching."),
    ]);
  });

  it("chapter 3, with Rwandan Genocide, with before and after equal, and with both, reads as approved", () => {
    const base = fill(step("rival-cards", 1).say);
    const plain = "Before: 1, plus 1 from Maastricht, minus 1, gives 1 point.";
    const rwanda = approved(
      "Before: 1, plus 1 from Maastricht, minus 1, minus 1 from Rwandan Genocide, and never below 1, gives 1 point.",
    );
    const after = approved("After: you spend 2,");
    const equal = approved("After: you also spend 1, so here the order doesn't change your points,");
    const choose = approved(
      "Choose After: Credibility asks 2 points spent on interventions this turn, and Before leaves you 1 point.",
    );
    const either = approved(
      "Either way you spend 1 point, short of the 2 that Credibility asks, so this turn ends with a credibility gap: 1 step to SAE.",
    );
    const withRwanda = base.replace(plain, rwanda);
    const withEqual = base.replace(after, equal).replace(choose, either);
    const withBoth = withRwanda.replace(after, equal).replace(choose, either);
    expect(new Set([base, withRwanda, withEqual, withBoth]).size).toBe(4);
    // Before and after are equal when the event first leaves the same points as the card's own: 1 then 1.
    const equalValues = { ...EXAMPLE, "pointsAfter:e1-sae-008": "1" };
    const [both, onlyRwanda, onlyEqual] = variantSays("rival-cards", 1);
    expect(fill(both!, equalValues)).toBe(withBoth);
    expect(fill(onlyRwanda!)).toBe(withRwanda);
    expect(fill(onlyEqual!, equalValues)).toBe(withEqual);
  });

  it("chapter 4, below 4 points, says how far below the draw the result falls, as approved", () => {
    const base = fill(step("intervene", 2).say);
    const four = approved("With 4 points, a stability-2 country such as Crimea gives a result equal to your draw.");
    const three = approved("With 3 points, a stability-2 country such as Crimea gives a result 1 below your draw.");
    const values = { ...EXAMPLE, "cardPoints:e1-lio-006": "3", "belowDraw:e1-lio-006": "1" };
    expect(fill(variantSays("intervene", 2)[0]!, values)).toBe(base.replace(four, three));
    // At 1 point: "3 below your draw", and "1 point", as the owner approved (#701).
    const one = { ...EXAMPLE, "cardPoints:e1-lio-006": "1", "belowDraw:e1-lio-006": "3" };
    expect(approved('At 1 point it reads "3 below your draw"')).toBeTruthy();
    expect(fill(variantSays("intervene", 2)[0]!, one)).toBe(
      base.replace(four, "With 1 point, a stability-2 country such as Crimea gives a result 3 below your draw."),
    );
  });

  it("chapter 4, at 5 points, says how far above the draw the result falls, as approved (#701)", () => {
    const base = fill(step("intervene", 2).say);
    const four = "With 4 points, a stability-2 country such as Crimea gives a result equal to your draw.";
    const five = approved("With 5 points, a stability-2 country such as Crimea gives a result 1 above your draw.");
    const values = { ...EXAMPLE, "cardPoints:e1-lio-006": "5", "aboveDraw:e1-lio-006": "1" };
    expect(variantSays("intervene", 2)).toHaveLength(2);
    expect(fill(variantSays("intervene", 2)[1]!, values)).toBe(base.replace(four, five));
  });

  it("fill every number of points and every place the doc says comes from the live game from a slot", () => {
    const slotted = (chapter: string, index: number, slots: string[]) => {
      const says = [step(chapter, index).say, ...variantSays(chapter, index)].join(" ");
      for (const slot of slots) expect(says).toContain(`{${slot}}`);
    };
    slotted("opening", 1, ["eventPoints:e1-lio-001", "influenceIn:lio", "homeNeighbours:lio"]);
    slotted("influence", 0, ["cardPoints:e1-lio-004"]);
    slotted("rival-cards", 1, ["pointsBefore:e1-sae-008", "pointsAfter:e1-sae-008", "modifierTakesOff:e1-neu-001"]);
    slotted("intervene", 1, ["cardPoints:e1-lio-006"]);
    slotted("intervene", 2, ["cardPoints:e1-lio-006", "belowDraw:e1-lio-006", "interveneExample:lio"]);
    slotted("escalation-realign", 0, ["cardPoints:e1-lio-002"]);
    slotted("tech-race", 1, ["cardPoints:e1-sae-004", "eventPoints:e1-sae-004", "techRaceCost:lio"]);
    slotted("tech-race", 2, ["cardPoints:e1-sae-004"]);
  });
});

describe("the order of the lessons (#1100, #1102)", () => {
  /** The chapter and step index of the one step whose lines include `fragment`. */
  const where = (fragment: string): { chapter: string; index: number; step: ReturnType<typeof step> } => {
    const found = lesson.chapters.flatMap((c) =>
      c.steps
        .map((s, index) => ({ chapter: c.id, index, step: s }))
        .filter((x) => said(x.step.say).some((l) => l.includes(fragment))),
    );
    expect(found, fragment).toHaveLength(1);
    return found[0]!;
  };
  const chapterIndex = (id: string): number => lesson.chapters.findIndex((c) => c.id === id);

  it("starts with the two sides and how to win, on the status strip, then how to place, until the first lead card", () => {
    expect(lesson.chapters.slice(0, 2).map((c) => [c.id, c.steps.length])).toEqual([
      ["sides", 1],
      ["opening-influence", 1],
    ]);
    expect(step("sides", 0)).toMatchObject({
      when: { start: true },
      style: "hint",
      piece: "status",
      until: { decision: "placeInfluence", side: "lio" },
    });
    expect(step("opening-influence", 0)).toMatchObject({
      when: { decision: "placeInfluence", side: "lio" },
      style: "hint",
      until: { decision: "chooseCard", side: "lio", turn: 1 },
    });
  });

  it("tells the learner at the opening bid that the card bid sits out until its deck reshuffles (owner, 19 Dec 2026)", () => {
    const opening = (lesson.asides ?? []).find((a) => "decision" in a.when && a.when.decision === "bidContingency");
    expect(opening?.say).toContain("The card you bid is out until that deck reshuffles.");
  });

  it("says nothing of a head start: the track starts even (owner, 19 Dec 2026)", () => {
    for (const s of lesson.chapters.flatMap((c) => c.steps)) {
      const text = said(s.say).join(" ");
      expect(text).not.toContain("7 steps towards SAE");
      expect(text).not.toContain("SAE +7");
      expect(text).not.toContain("to even the game");
    }
  });

  it("teaches Escalation just before the learner's first intervention, and which regions close on turn 2 (owner, 23 Dec 2026)", () => {
    const escalation = where("Intervening in a battleground raises Escalation by 1.");
    expect(escalation).toMatchObject({ chapter: "rival-cards", index: 2 });
    expect(escalation.step).toMatchObject({
      when: { decision: "chooseAction", side: "lio", turn: 1 },
      piece: "status",
      allow: [{ kind: "chooseAction", action: "intervene" }],
    });
    expect(chapterIndex(escalation.chapter)).toBeLessThan(chapterIndex("intervene"));
    expect(where("At Escalation 3, Eastern Europe and Central Asia closes")).toMatchObject({
      chapter: "escalation-realign",
      index: 0,
    });
  });

  it("teaches era scoring in turn 2, before the turn that Era 1 scores in (turn 3), and not in the scoring chapter", () => {
    const scoring = where("every region scores in turn");
    expect(scoring).toMatchObject({ chapter: "intervene", index: 0 });
    expect(scoring.step.when).toMatchObject({ decision: "chooseCard", side: "lio", turn: 2 });
    expect(chapterIndex(scoring.chapter)).toBeLessThan(chapterIndex("tech-race"));
    expect(fill(scoring.step.say)).toContain(
      approved("At the end of turn 3, Era 1 is over, and every region scores in turn."),
    );
  });
});

describe("chapter 6's variants (#701)", () => {
  const all3 = "All 3 points go to this one try, so any above the cost are lost.";
  it("when Second Chechen War can't pay the step, read as approved, with the doc's example of 1 point and a cost of 2", () => {
    const values = { ...EXAMPLE, "cardPoints:e1-sae-004": "1", "techRaceCost:lio": "2" };
    const base = fill(step("tech-race", 1).say, values);
    const play = "Play Second Chechen War, SAE's card, on the tech race.";
    const cantPay = approved(
      "Your 1 point can't pay this step's cost of 2 this turn. Play Second Chechen War for its points and place " +
        "influence instead: its event, SAE's, still happens.",
    );
    const anyOther =
      "Played any other way, its event would give SAE 2 points and raise Escalation. Points spent on the tech race " +
      "cancel a rival card's event.";
    const thisWay = approved(
      "Played this way, its event gives SAE 2 points and raises Escalation. Points spent on the tech race would " +
        "have cancelled it.",
    );
    const expected = base.replace(play, cantPay).replace(anyOther, thisWay);
    expect(expected).toBe(`${cantPay} ${thisWay}`);
    expect(variantSays("tech-race", 1).map((s) => fill(s, values))).toEqual([expected]);

    const track = fill(step("tech-race", 2).say);
    expect(approved(all3)).toBeTruthy();
    expect(track).toContain(all3);
    expect(fill(variantSays("tech-race", 2)[0]!, values)).toBe(track.replace(`${all3} `, ""));
  });

  it("at 1 point, say the point goes to the one try, without 'so any above the cost are lost', as approved", () => {
    const values = { ...EXAMPLE, "cardPoints:e1-sae-004": "1" };
    const track = fill(step("tech-race", 2).say);
    const one = approved("Your 1 point goes to this one try.");
    expect(fill(variantSays("tech-race", 2)[1]!, values)).toBe(track.replace(all3, one));
  });

  it("let the tech race's last step coach placing when the points can't pay, its words unchanged", () => {
    const [cantPay] = step("tech-race", 3).variants!;
    expect(cantPay!.say).toBe(step("tech-race", 3).say);
    expect(cantPay!.allow).toEqual([{ kind: "chooseAction", action: "place" }]);
  });
});
