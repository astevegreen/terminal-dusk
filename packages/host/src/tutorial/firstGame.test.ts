// The real tutorial lesson's coached turn (owner, 24 Dec 2026; docs/design/tutorial.md, "Turn 1: nine boxes"), played
// through a real first-deck tutorial game: the learner follows the coaching, SAE plays as the test helper does. It
// checks the answers each box allows and that each line's slots fill from the live frame.
import { TUTORIAL_LESSONS, type Lesson } from "@terminal-dusk/content";
import type { DecisionKind } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { playLesson, type Played, type Showing } from "../test/playLesson.ts";
import { eventsFirst, learnerFrames, type Picker } from "../test/tutorialGame.ts";
import type { Frame } from "../types.ts";
import { startTutorial, stepTutorial } from "./runner.ts";

const lesson = TUTORIAL_LESSONS.find((l) => l.id === "first-game") as Lesson;
const game = playLesson(lesson, undefined, undefined, undefined, true);

const text = (g: Played, step: string): string => g.lines.find((l) => l.step === step)!.text;
/** What the learner could answer at the first `decision` asked while `step` showed. */
const at = (g: Played, step: string, decision: DecisionKind): Showing => {
  const found = g.asked.find((a) => a.step === step && a.decision === decision);
  if (found === undefined) throw new Error(`No ${decision} while ${step} showed.`);
  return found;
};

describe("the coached turn, played through by a learner who presses OK", () => {
  it("shows the nine chapters in order, the first battleground's line inside the sixth", () => {
    const steps = game.lines.map((l) => l.step);
    expect([...new Set(steps)]).toEqual([
      "goal/0",
      "bid/0",
      "placing/0",
      "lead-card/0",
      "event/0",
      "points/0",
      "points/1",
      "rival-card/0",
      "order/0",
      "intervene/0",
    ]);
  });

  it("fills each line's slots from the live frame", () => {
    for (const { text: words } of game.lines) expect(words).not.toMatch(/[{}]/);
    expect(text(game, "event/0")).toMatch(/^You have 1 point\. Press Place influence, then tap a glowing country\./);
    expect(text(game, "points/0")).toBe("Now play NATO Enlargement 1999 for its points. You get 4 to place.");
    expect(text(game, "order/0")).toBe("Choose Points first, so you spend 3 points now instead of 2.");
  });

  it("fills the places behind Why? from where this learner has influence", () => {
    const whys = new Map<string, string>();
    let runner = startTutorial(lesson);
    let placed: string[] = [];
    playLesson(lesson, undefined, (f) => {
      const out = stepTutorial(runner, f);
      runner = out.runner;
      if (out.chapter?.id === "event" && out.why !== null && !whys.has("event")) {
        whys.set("event", out.why);
        const { map, influence } = f.view.public;
        const held = new Set((influence ?? []).filter((e) => e.lio > 0).map((e) => e.country));
        placed = map!.countries.filter((c) => held.has(c.id)).map((c) => c.name);
      }
      return f;
    });
    expect(placed.length).toBeGreaterThan(0);
    expect(whys.get("event")).toContain(`where you already have influence (${placed.join(", ")})`);
  });

  it("counts down what Mexico still needs as the learner places, then names a battleground still in reach", () => {
    /** The first sentence of the battleground's line each time it changes, with Mexico as `mexico` leaves it. */
    const seen = (mexico: (f: Frame) => Frame = (f) => f) =>
      playLesson(lesson, undefined, mexico).lines.flatMap((l) =>
        l.step === "points/1" ? [l.text.split(".")[0]!] : [],
      );
    const plain = seen();
    expect(plain[0]).toBe("2 more influence makes Mexico yours");
    expect(plain.slice(1).every((l) => !l.includes("Mexico"))).toBe(true);
    // A learner who controls Mexico already is never asked for it again.
    const won = seen((f) => {
      const { influence } = f.view.public;
      if (influence === undefined) return f;
      const held = influence.map((e) => (e.country === "mexico" ? { ...e, lio: 2, sae: 0 } : e));
      return { ...f, view: { ...f.view, public: { ...f.view.public, influence: held } } };
    });
    expect(won.some((l) => l.includes("Mexico"))).toBe(false);
  });
});

describe("the battleground's box once the last point is spent", () => {
  it("no longer asks for influence, through SAE's whole reply", () => {
    let runner = startTutorial(lesson);
    const said: { placing: boolean; text: string; piece: unknown }[] = [];
    playLesson(lesson, undefined, (f) => {
      const out = stepTutorial(runner, f);
      runner = out.runner;
      if (out.chapter?.id === "points" && runner.step === 1 && out.coaching !== null)
        said.push({ placing: f.decision?.kind === "placeInfluence", text: out.coaching, piece: out.piece });
      return f;
    });
    const waiting = said.filter((s) => !s.placing);
    expect(said.some((s) => s.placing && s.text.includes("more influence makes"))).toBe(true);
    expect(waiting.length).toBeGreaterThan(0);
    for (const s of waiting) expect(s.text).not.toContain("more influence makes");
    // The box and its ring stay beside the last battleground it named.
    const named = said.filter((s) => s.text.includes("more influence makes")).at(-1)!;
    expect(named.piece).not.toEqual({ country: "mexico" });
    for (const s of waiting) expect(s.piece).toEqual(named.piece);
  });
});

describe("the answers each box allows", () => {
  it("names the card to play or pick, from a hand that holds others", () => {
    for (const [step, decision, card] of [
      ["lead-card/0", "chooseCard", "chooseCard e1-lio-001"],
      ["points/0", "playCardAs", "playCardAs e1-lio-004 points"],
      ["rival-card/0", "playCardAs", "playCardAs e1-sae-001 points"],
    ] as const) {
      const shown = at(game, step, decision);
      expect(shown.allowed, step).toEqual([card]);
      expect(shown.legal.length, step).toBeGreaterThan(1);
    }
  });

  it("allows placing only for the event's and the first card's points, and any glowing country", () => {
    for (const step of ["event/0", "points/0"]) {
      const shown = at(game, step, "chooseAction");
      expect(shown.allowed, step).toEqual(["chooseAction place"]);
      expect(shown.legal.length, step).toBeGreaterThan(1);
    }
    for (const step of ["placing/0", "event/0", "points/1"]) {
      const shown = at(game, step, "placeInfluence");
      expect(shown.allowed, step).toEqual(shown.legal);
    }
  });

  it("asks for After, then for an intervention, in any country open to one", () => {
    const order = at(game, "order/0", "rivalEventOrder");
    expect(order.allowed).toEqual(["rivalEventOrder after"]);
    expect(order.legal).toHaveLength(2);
    const act = at(game, "intervene/0", "chooseAction");
    expect(act.allowed).toEqual(act.legal.filter((a) => a.startsWith("chooseAction intervene")));
    expect(act.allowed.length).toBeGreaterThan(1);
    expect(act.legal).toContain("chooseAction place");
  });

  it("never limits the bid", () => {
    const bid = playLesson(lesson, undefined, undefined, undefined, true).asked.filter(
      (a) => a.decision === "bidContingency",
    );
    for (const b of bid) expect(b.allowed).toEqual(b.legal);
  });
});

describe("Credibility on turn 1 (#1154)", () => {
  it("has the learner intervene on turn 1's last play, so turn 1 ends with no gap", () => {
    const gaps: { side: string; turn: unknown }[] = [];
    playLesson(lesson, undefined, (f) => {
      for (const e of f.events) if (e.kind === "credibilityGap") gaps.push({ side: e.side, turn: f.view.public.turn });
      return f;
    });
    // Turn 1's end is checked once the turn counter has moved on to 2.
    expect(gaps.filter((g) => g.turn === 2 && g.side === "lio")).toEqual([]);
  });
});

describe("box 8 when SAE's first card changes the learner's sum (#1106)", () => {
  /** SAE plays `card` for its event when it next may, after its lead card. */
  const saePlays =
    (card: string, done: () => void): Picker =>
    (side, decision, answers) => {
      const event = answers.find((a) => a.kind === "playCardAs" && a.card === card && a.as === "event");
      if (side !== "sae" || event === undefined) return eventsFirst(side, decision, answers);
      done();
      return event;
    };

  /** The game with SAE playing `card`: box 8's words, and the points the engine offers after each order. */
  const played = (card: string) => {
    let saePlayed = false;
    const sae = saePlays(card, () => (saePlayed = true));
    const g = playLesson(lesson, sae, undefined, undefined, true);
    const points = (event: "before" | "after"): number => {
      let asked = false;
      const pick: Picker = (side, decision, answers) => {
        if (side !== "lio") return sae(side, decision, answers);
        if (decision.kind === "rivalEventOrder") {
          asked = true;
          return { kind: "rivalEventOrder", event };
        }
        // The coached plays: Maastricht leads, then NATO Enlargement and Battle of Mogadishu for their points.
        const coached = answers.find(
          (a) =>
            (a.kind === "chooseCard" && a.card === "e1-lio-001") ||
            (a.kind === "playCardAs" && (a.card === "e1-lio-004" || a.card === "e1-sae-001") && a.as === "points"),
        );
        return coached ?? eventsFirst(side, decision, answers);
      };
      for (const frame of learnerFrames(pick, 200, lesson)) {
        const d = frame.decision;
        if (asked && d?.kind === "chooseAction") return (d.options as { points: number }).points;
      }
      throw new Error("The game never reached Battle of Mogadishu's points.");
    };
    let why = "";
    let runner = startTutorial(lesson);
    playLesson(lesson, sae, (f) => {
      const out = stepTutorial(runner, f);
      runner = out.runner;
      if (out.chapter?.id === "order" && out.why !== null) why ||= out.why;
      return f;
    });
    return { say: text(g, "order/0"), why, before: points("before"), after: points("after"), saePlayed };
  };

  const PLAIN = "Event first: 2, plus 1 from Maastricht, minus 1, gives 2 points.";

  // Every card SAE can play before box 8: its hand, less its lead card.
  it.each([
    ["Shanghai Five", "e1-sae-006", 2, 3, PLAIN],
    ["Second Chechen War", "e1-sae-004", 2, 3, PLAIN],
    ["The Hanssen Leak", "e1-sae-005", 2, 3, PLAIN],
    ["Ruble Default", "e1-neu-003", 2, 3, PLAIN],
    ["Embassy Bombings", "e1-neu-011", 2, 3, PLAIN],
    [
      "Srebrenica and Dayton",
      "e1-neu-009",
      1,
      2,
      "Event first: 2, plus 1 from Maastricht, minus 1, minus 1 from Srebrenica and Dayton, and never below 1, gives 1 point.",
    ],
    [
      "First Crew on the ISS",
      "e1-neu-007",
      3,
      4,
      "Event first: 2, plus 1 from Maastricht, minus 1, plus 1 from First Crew on the ISS, gives 3 points.",
    ],
  ])("after SAE plays %s, gives the sum the engine then plays", (_, card, before, after, sum) => {
    const box = played(card);
    expect(box.saePlayed, "SAE played the card").toBe(true);
    expect([box.before, box.after]).toEqual([before, after]);
    expect(box.say).toBe(`Choose Points first, so you spend ${after} points now instead of ${before}.`);
    expect(box.why).toContain(sum);
    expect(box.why).toContain(`Points first: you spend ${after} points,`);
  });
});

describe("box 7's promise (#1106)", () => {
  it("SAE still gets Battle of Mogadishu's event after the learner spends its points first", () => {
    let ordered = false;
    const learner: Picker = (side, decision, answers) => {
      if (side !== "lio") return eventsFirst(side, decision, answers);
      if (decision.kind === "rivalEventOrder") {
        ordered = true;
        return { kind: "rivalEventOrder", event: "after" };
      }
      const coached = answers.find(
        (a) =>
          (a.kind === "chooseCard" && a.card === "e1-lio-001") ||
          (a.kind === "playCardAs" && (a.card === "e1-lio-004" || a.card === "e1-sae-001") && a.as === "points"),
      );
      return coached ?? eventsFirst(side, decision, answers);
    };
    const somalia = (f: Frame): number => f.view.public.influence!.find((e) => e.country === "somalia")?.sae ?? 0;
    let spending = false;
    for (const frame of learnerFrames(learner, 200, lesson)) {
      if (!ordered) continue;
      if (!frame.view.public.markers.includes("intervention fatigue")) {
        spending ||= Boolean(frame.decision);
        continue;
      }
      expect(spending).toBe(true);
      expect(somalia(frame)).toBe(1);
      return;
    }
    throw new Error("Battle of Mogadishu's event never happened.");
  });
});
