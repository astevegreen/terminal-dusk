// Status strip fixes from the 11 Dec 2026 playtests: the opening (#1078), the score track's screen-reader text (#1088)
// and Credibility's count (#1085). The strip's order and sentences are in statusStrip.test.tsx.
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { tagAt } from "../test/html.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame } from "./test/mapFixture.ts";

/** The test mode's own map, which has scoring (a track that ends at 20), with this score and Escalation. */
const scored = (score: number, escalation = 2): Frame => {
  const base = baseFrame();
  return { ...base, view: { ...base.view, public: { ...base.view.public, score, escalation, era: "era-1" } } };
};
const html = (shown: Frame): string =>
  renderToString(
    <GameScreen
      frame={shown}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
    />,
  );
const stripOf = (out: string): string => {
  const start = tagAt(out, "div", { class: "game-top" });
  const end = tagAt(out, "section", { "data-testid": "prompt" });
  if (start < 0 || end <= start) throw new Error("no strip");
  return out.slice(start, end);
};

/** The scored frame with the opening running (#1078). */
const opening = (base: Frame = scored(0)): Frame => ({
  ...base,
  view: {
    ...base.view,
    public: { ...base.view.public, opening: { influence: 7, countries: { lio: [], sae: [] } } },
  },
});
/** The scored frame on a map with Credibility: 2 a turn up to Escalation 3, 1 above; the viewer has spent `spent`. */
const credited = (spent: number, viewer: Frame["viewer"] = "lio", escalation = 2): Frame => {
  const base = scored(0, escalation);
  const pub = base.view.public;
  const map = {
    ...pub.map!,
    credibility: {
      bands: [
        { from: 0, required: 2 },
        { from: 4, required: 1 },
      ],
      gap: 1,
    },
  };
  const credibility = viewer === "sae" ? { lio: 1, sae: spent } : { lio: spent, sae: 1 };
  return { ...base, viewer, view: { ...base.view, public: { ...pub, map, credibility } } };
};

type Side = "lio" | "sae";
/** `frame` with this turn's Credibility record (#1140) set: highest Escalation, and who answered, had a target, was played for. */
const withTurn = (
  frame: Frame,
  turn: Partial<{ highest: number; answered: Side[]; target: Side[]; excused: Side[] }>,
  credibility?: { bands: { from: number; required: number }[] },
): Frame => {
  const pub = frame.view.public;
  const map =
    credibility === undefined ? pub.map! : { ...pub.map!, credibility: { ...pub.map!.credibility!, ...credibility } };
  const record = { highest: pub.escalation!, answered: [], target: [], excused: [], ...turn };
  return { ...frame, view: { ...frame.view, public: { ...pub, map, credibilityTurn: record } } };
};

describe("the opening has its own strip (#1078)", () => {
  it("names the opening in place of the turn, and shows no plays count", () => {
    const out = html(opening());
    expect(stripOf(out)).toContain("Opening");
    expect(out).not.toContain("Turn 1");
    expect(out).not.toContain("Plays this turn");
  });
  it("goes back to the turn and its plays on turn 1's first frame", () => {
    const out = html(scored(0));
    expect(stripOf(out)).toContain("Turn 1 of 2");
    expect(out).toContain("Plays this turn: 0 of 4");
    expect(stripOf(out)).not.toContain("Opening");
  });
});

describe("the score track's screen-reader text says it as the screen does (#1088)", () => {
  it("names each side's end with that side's own number, never a sign", () => {
    const strip = stripOf(html(scored(7)));
    expect(strip).toContain("LIO wins at LIO 20");
    expect(strip).toContain("SAE wins at SAE 20");
    expect(strip).not.toContain("wins at -20");
    expect(strip).not.toContain("wins at +20");
    expect(strip).toContain("SAE +7");
  });
});

describe("Credibility shows this turn's spend against the target (#1085)", () => {
  it("reads 0 of 2 before an intervention and 1 of 2 after one", () => {
    expect(stripOf(html(credited(0)))).toContain("Credibility 0 of 2");
    expect(stripOf(html(credited(1)))).toContain("Credibility 1 of 2");
  });
  it("never counts past the target: 5 points spent of 2 reads 2 of 2", () => {
    const out = stripOf(html(credited(5)));
    expect(out).toContain("Credibility 2 of 2");
    expect(out).toContain("Cred 2/2");
    expect(out).not.toContain("5 of 2");
    expect(stripOf(html(credited(5, "spectator")))).toContain("Credibility LIO 2, SAE 1 of 2");
  });
  it("uses the target of the Escalation band the turn is in", () => {
    expect(stripOf(html(credited(0, "lio", 5)))).toContain("Credibility 0 of 1");
  });
  it("shows the viewer's own side, and both sides to a spectator", () => {
    expect(stripOf(html(credited(0, "sae")))).toContain("Credibility 0 of 2");
    expect(stripOf(html(credited(0, "spectator")))).toContain("Credibility LIO 0, SAE 1 of 2");
  });
  it("reads the requirement at the turn's highest Escalation, even after a crisis dropped it (#1152)", () => {
    // Escalation is 3 now (needs 2), but the turn reached 5 (needs 1).
    expect(stripOf(html(withTurn(credited(0, "lio", 3), { highest: 5 })))).toContain("Credibility 0 of 1");
    // Escalation now is higher than the record's highest: the higher wins.
    expect(stripOf(html(withTurn(credited(0, "lio", 5), { highest: 3 })))).toContain("Credibility 0 of 1");
  });
  it("says nothing is owed when the turn's highest Escalation needs nothing (#1152)", () => {
    const frame = withTurn(
      credited(0, "lio", 3),
      { highest: 5 },
      {
        bands: [
          { from: 0, required: 2 },
          { from: 5, required: 0 },
        ],
      },
    );
    expect(stripOf(html(frame))).toContain("Credibility: nothing owed");
    expect(stripOf(html(frame))).not.toContain("0 of 0");
  });
  it("says nothing is owed to a side the game played for this turn (#1152)", () => {
    const frame = withTurn(credited(0, "lio"), { excused: ["lio"] });
    expect(stripOf(html(frame))).toContain("Credibility: nothing owed");
    expect(stripOf(html(withTurn(credited(0, "sae"), { excused: ["lio"] })))).toContain("Credibility 0 of 2");
  });
  it("still shows what is owed to a side with no target so far: a later answer may find one (#1152)", () => {
    const frame = withTurn(credited(0, "lio"), { answered: ["lio"], target: [] });
    expect(stripOf(html(frame))).toContain("Credibility 0 of 2");
  });
  it("shows a spectator the excused side as excused (#1152)", () => {
    const frame = withTurn(credited(0, "spectator"), { excused: ["sae"] });
    expect(stripOf(html(frame))).toContain("Credibility LIO 0, SAE excused of 2");
  });
  it("shows nothing on a map without Credibility, or during the opening", () => {
    expect(stripOf(html(scored(0)))).not.toContain("Credibility");
    expect(stripOf(html(opening(credited(0))))).not.toContain("Credibility");
  });
});
