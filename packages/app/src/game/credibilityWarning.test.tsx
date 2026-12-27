// The warning before a side's last card of a turn that Credibility is still owed (27 Dec 2026 playtest, number 9): its
// words, when it shows, and its place in the thin banner of any game a player answers in.
import type { AnswerValue, Decision, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { credibilityWarning } from "./credibilityWarning.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame } from "./test/mapFixture.ts";

type Shape = {
  side?: Side;
  kind?: Decision["kind"];
  playsMade?: number;
  spent?: number;
  escalation?: number;
  /** Where both sides have influence; nowhere means no country is open. */
  open?: boolean;
  /** The sides that had a chance to intervene earlier this turn. */
  target?: Side[];
  excused?: Side[];
};

/** A frame waiting for `side`'s play, two plays a side, on a map asking 2 points (none from Escalation 5). */
function shaped(shape: Shape = {}): Frame {
  const { side = "lio", kind = "playCardAs", playsMade = side === "lio" ? 2 : 3, spent = 0, escalation = 2 } = shape;
  const { open = true, target = [], excused = [] } = shape;
  const base = baseFrame();
  const pub = base.view.public;
  const bands = [
    { from: 0, required: 2 },
    { from: 5, required: 0 },
  ];
  return {
    ...base,
    viewer: side,
    decision: { id: "d1", side, kind, options: { cards: [], actions: ["place"], targets: [], points: 3 } } as Decision,
    view: {
      ...base.view,
      public: {
        ...pub,
        map: { ...pub.map!, credibility: { bands, gap: 1 } },
        influence: pub.map!.countries.map((c) => ({ country: c.id, lio: open ? 1 : 0, sae: open ? 1 : 0 })),
        playsPerTurn: 2,
        playsMade,
        escalation,
        credibility: { lio: 0, sae: 0, [side]: spent },
        credibilityTurn: { highest: escalation, answered: [side], target, excused },
      },
    },
  };
}

describe("the warning before the last card of a turn", () => {
  it("says how many points are missing and that falling short gives the other side a step", () => {
    expect(credibilityWarning(shaped())).toBe(
      "Last card this turn: spend 2 more points on interventions, or SAE gains 1 step (Credibility).",
    );
    expect(credibilityWarning(shaped({ side: "sae", spent: 1 }))).toBe(
      "Last card this turn: spend 1 more point on interventions, or LIO gains 1 step (Credibility).",
    );
  });

  it("stays while the last card's points are still to be given to an action, and goes once they are", () => {
    for (const side of ["lio", "sae"] as const) {
      const playsMade = side === "lio" ? 3 : 4;
      expect(credibilityWarning(shaped({ side, kind: "chooseAction", playsMade }))).toContain("Last card this turn");
      expect(credibilityWarning(shaped({ side, kind: "placeInfluence", playsMade }))).toBeNull();
    }
  });

  it("says the step will be lost, asking for nothing, when no country is open any more", () => {
    expect(credibilityWarning(shaped({ open: false, target: ["lio"] }))).toBe(
      "As things stand, SAE gains 1 step at the turn's end: you are 2 intervention points short, and no country is open.",
    );
  });

  it("says nothing when nothing would be lost", () => {
    const quiet: Record<string, Shape> = {
      "an earlier card of the turn": { playsMade: 0 },
      "SAE's first card": { side: "sae", playsMade: 1 },
      "the points are spent": { spent: 2 },
      "Escalation asks none": { escalation: 5 },
      "no country was open all turn": { open: false, target: ["sae"] },
      "the game played for the side this turn": { excused: ["lio"] },
    };
    for (const [why, shape] of Object.entries(quiet)) expect(credibilityWarning(shaped(shape)), why).toBeNull();
  });

  it("is only for the player whose decision waits, after the opening", () => {
    const frame = shaped();
    expect(credibilityWarning({ ...frame, viewer: "spectator" })).toBeNull();
    expect(credibilityWarning({ ...frame, decision: null })).toBeNull();
    const pub = { ...frame.view.public, opening: { influence: 7, countries: { lio: [], sae: [] } } };
    expect(credibilityWarning({ ...frame, view: { ...frame.view, public: pub } })).toBeNull();
  });
});

describe("the warning on the game screen", () => {
  const html = (frame: Frame, extra: { onAnswer?: (v: AnswerValue) => void; sending?: boolean }): string =>
    renderToString(
      <GameScreen
        frame={frame}
        log={[]}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        {...extra}
      />,
    );

  it("shows in the thin banner while the player can answer, and not in a replay or while an answer is sent", () => {
    const onAnswer = (): void => undefined;
    const frame = shaped({ kind: "chooseAction", playsMade: 3 });
    expect(html(frame, { onAnswer })).toContain('data-testid="credibility-warning"');
    expect(html(frame, {})).not.toContain("credibility-warning");
    expect(html(frame, { onAnswer, sending: true })).not.toContain("credibility-warning");
  });
});
