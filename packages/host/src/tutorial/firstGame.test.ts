// The real tutorial lesson (#700, #701), played through a real first-deck tutorial game: the learner follows
// the coaching, SAE plays as the test helper does. It checks the answers each step allows and that each line's slots
// fill from the live frame.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import { describe, expect, it } from "vitest";
import { playLesson, type Showing } from "../test/playLesson.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;

const game = playLesson(lesson);

describe("the first-game lesson, played through", () => {
  it("shows the two hints before turn 1, then every step of the seven chapters, in order, then ends its coaching", () => {
    expect(game.lines.map((l) => l.step)).toEqual([
      "sides/0",
      "opening-influence/0",
      "opening/0",
      "opening/1",
      "influence/0",
      "influence/1",
      "rival-cards/0",
      "rival-cards/1",
      "rival-cards/2",
      "intervene/0",
      "intervene/1",
      "intervene/2",
      "intervene/3",
      "escalation-realign/0",
      "escalation-realign/1",
      "tech-race/0",
      "tech-race/1",
      "tech-race/2",
      "tech-race/3",
      "tech-race/4",
      "scoring/0",
    ]);
    expect(game.over).toBe(true);
  });

  it("says who the sides are and how to win from the first frame, then how placing works (owner, 23 Dec 2026)", () => {
    expect(game.lines[0]!.step).toBe("sides/0");
    expect(game.lines[0]!.text).toMatch(/^You lead LIO, .* the side it leans towards after 2025 wins\.$/);
    expect(game.lines[1]!.text).toMatch(/^Each influence costs 1 point and goes in your own opening countries\./);
  });

  it("says what Escalation does as the learner first chooses where to intervene (owner, 23 Dec 2026)", () => {
    const line = game.lines.find((l) => l.step === "rival-cards/2")!.text;
    expect(line).toMatch(/^Intervening in a battleground raises Escalation by 1\./);
    expect(game.asked.find((a) => a.step === "rival-cards/2")!.decision).toBe("chooseAction");
  });

  it("shows the era scoring lesson with turn 2's lead card, a turn before Era 1 scores (#1100)", () => {
    const [lead, scoring] = game.lines.find((l) => l.step === "intervene/0")!.text.split("\n\n");
    expect(lead).toMatch(/^Turn 2: both hands fill back up to 8\. Pick Partnership for Peace/);
    expect(scoring).toMatch(/^At the end of turn 3, Era 1 is over, and every region scores in turn\. /);
    expect(game.lines.findIndex((l) => l.step === "intervene/0")).toBeLessThan(
      game.lines.findIndex((l) => l.step === "tech-race/0"),
    );
  });

  it("fills each line's slots from the live frame", () => {
    for (const { text } of game.lines) expect(text).not.toMatch(/[{}]/);
    const text = (step: string) => game.lines.find((l) => l.step === step)!.text;
    // SAE's event line shows together with Maastricht's, until LIO's next play (owner, 28 Nov 2026, in chat).
    const [hongKong, maastricht] = text("opening/1").split("\n\n");
    expect(hongKong).toMatch(/^SAE picked Handover of Hong Kong\. The card with more action points goes first/);
    // The scripted learner put all its opening influence in Canada, the first of its list (#1073).
    expect(maastricht).toMatch(
      /^Maastricht gives you 1 point now\. You can place where you already have influence \(Taiwan, Canada\), next to it, or next to the United States \(Mexico, Cuba, Canada\)\./,
    );
    expect(text("influence/0")).toContain("so 4 to spend.");
    expect(text("rival-cards/1")).toContain("gives 1 point. After: you spend 2, and the penalty");
    expect(text("intervene/1")).toContain("Play Desert Storm Coalition for its 4 points");
    expect(text("intervene/2")).toContain(
      "With 4 points, a stability-2 country such as Crimea gives a result equal to your draw.",
    );
  });
});

describe("Credibility on turn 1 (#1154)", () => {
  it("teaches the rule on turn 1's last play and lets that play intervene, so the learner ends turn 1 with no gap", () => {
    const gaps: { side: string; turn: unknown }[] = [];
    const played = playLesson(lesson, undefined, (f) => {
      for (const e of f.events) if (e.kind === "credibilityGap") gaps.push({ side: e.side, turn: f.view.public.turn });
      return f;
    });
    const rivalStep = played.lines.find((l) => l.step === "rival-cards/0")!;
    expect(rivalStep.text).toContain("Credibility: at each turn's end");
    const intervene = played.asked.find((a) => a.step === "rival-cards/2" && a.decision === "chooseAction")!;
    expect(intervene.allowed.length).toBeGreaterThan(0);
    for (const answer of intervene.allowed) expect(answer).toMatch(/^chooseAction intervene\b/);
    // Turn 1's end is checked once the turn counter has moved on to 2.
    expect(gaps.filter((g) => g.turn === 2 && g.side === "lio")).toEqual([]);
    expect(played.lines.findIndex((l) => l.step === "rival-cards/0")).toBeLessThan(
      played.lines.findIndex((l) => l.step === "intervene/0"),
    );
  });
});

describe("the answers each step allows", () => {
  /** What the learner could answer at the first `decision` asked while `step` showed. */
  const at = (step: string, decision: string): Showing => {
    const found = game.asked.find((a) => a.step === step && a.decision === decision);
    if (found === undefined) throw new Error(`No ${decision} while ${step} showed.`);
    return found;
  };

  it("chapters 1-4 name the card to play, from a hand that holds others", () => {
    for (const [step, decision, card] of [
      ["opening/0", "chooseCard", "chooseCard e1-lio-001"],
      ["influence/0", "playCardAs", "playCardAs e1-lio-004 points"],
      ["rival-cards/0", "playCardAs", "playCardAs e1-sae-008 points"],
      ["intervene/0", "chooseCard", "chooseCard e1-lio-012"],
      ["intervene/1", "playCardAs", "playCardAs e1-lio-006 points"],
    ] as const) {
      const shown = at(step, decision);
      expect(shown.allowed, step).toEqual([card]);
      expect(shown.legal.length, step).toBeGreaterThan(1);
    }
  });

  it("chapters 1-2 allow placing only, chapter 3 intervening (and the event After) only, and chapter 4 intervening only", () => {
    for (const step of ["opening/1", "influence/0"]) {
      const shown = at(step, "chooseAction");
      expect(shown.allowed, step).toEqual(["chooseAction place"]);
      expect(shown.legal.length, step).toBeGreaterThan(1);
    }
    const intervene = at("intervene/2", "chooseAction");
    expect(intervene.allowed.length).toBeGreaterThan(0);
    for (const answer of intervene.allowed) expect(answer).toMatch(/^chooseAction intervene\b/);
    expect(intervene.legal.some((a) => !a.startsWith("chooseAction intervene"))).toBe(true);
  });

  it("chapter 3 allows intervening only, and the event After only, from a hand that holds other answers (#1154)", () => {
    const act = at("rival-cards/2", "chooseAction");
    expect(act.legal.some((a) => a.startsWith("chooseAction place"))).toBe(true);
    expect(act.allowed.every((a) => a.startsWith("chooseAction intervene"))).toBe(true);
    const order = at("rival-cards/1", "rivalEventOrder");
    expect(order.allowed).toEqual(["rivalEventOrder after"]);
    expect(order.legal.length).toBeGreaterThan(1);
  });

  it("the turn 2 opening pick is a coached step inside chapter 4", () => {
    expect(lesson.chapters[5]!.steps[0]).toMatchObject({
      when: { decision: "chooseCard", side: "lio", turn: 2 },
      style: "coach",
    });
  });
});
