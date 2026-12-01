// Whose turn it is on the game screen (#771): each side's emblem in the status strip, lit while it is to move and
// dimmed otherwise; an online deadline ring only around a side to move that has a deadline; and the thin banner's
// line naming whom the game waits on, from a server render.
import type { Decision, Side, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DeadlineRings } from "../online/matchClock.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const decision = (side: Side, kind: Decision["kind"] = "playCardAs"): Decision => ({
  id: `d-${side}`,
  side,
  kind,
  options: {},
});
/** A frame for `viewer` with these decisions pending; the viewer's own one is its decision. */
function frameWith(viewer: Viewer, pending: Decision[]): Frame {
  const base = withMap(baseFrame());
  return {
    ...base,
    viewer,
    decision: pending.find((d) => d.side === viewer) ?? null,
    view: { ...base.view, public: { ...base.view.public, pending } },
  };
}
const html = (frame: Frame, extra: Partial<GameScreenProps> = {}): string =>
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
const lit = (out: string): Record<string, string> =>
  Object.fromEntries(
    [...out.matchAll(/class="side-emblem" data-side="(\w+)" data-lit="(\w+)"/g)].map((m) => [m[1]!, m[2]!]),
  );
const rings = (out: string): string[] =>
  [
    ...out.matchAll(
      /<span class="side-mark" data-side="(\w+)"><svg[^]*?<\/svg>(<svg class="side-ring" data-fill="(\d+)")?/g,
    ),
  ]
    .filter((m) => m[2] !== undefined)
    .map((m) => `${m[1]}:${m[3]}`);
const waiting = (out: string): string | undefined => /data-testid="waiting">([^<]*)</.exec(out)?.[1];

describe("each side's emblem shows whose turn it is", () => {
  it("lights the side to move's emblem and dims the other's", () => {
    expect(lit(html(frameWith("lio", [decision("sae")])))).toEqual({ lio: "false", sae: "true" });
    expect(lit(html(frameWith("lio", [decision("lio")])))).toEqual({ lio: "true", sae: "false" });
  });
  it("lights both during the opening pick, and only the rival once the viewer has picked", () => {
    const opening = [decision("lio", "chooseCard"), decision("sae", "chooseCard")];
    expect(lit(html(frameWith("lio", opening)))).toEqual({ lio: "true", sae: "true" });
    expect(lit(html(frameWith("lio", [opening[1]!])))).toEqual({ lio: "false", sae: "true" });
  });
  it("draws each emblem as a plain SVG mark, with no picture", () => {
    const out = html(frameWith("lio", [decision("sae")]));
    expect(out.match(/class="side-emblem"/g)).toHaveLength(2);
    expect(out).not.toMatch(/<img[^>]*side-emblem/);
  });
});

describe("the online deadline ring", () => {
  const far = Date.now() + 10 * 86_400_000;
  const both: DeadlineRings = { lio: { at: far, days: 7 }, sae: { at: far, days: 7 } };
  it("shows no ring in a game without a deadline", () => {
    expect(rings(html(frameWith("lio", [decision("sae")])))).toEqual([]);
  });
  it("rings only the sides to move, even when the clock has a deadline for the other", () => {
    expect(rings(html(frameWith("lio", [decision("sae")]), { deadlines: both }))).toEqual(["sae:100"]);
  });
  it("rings both sides during the opening pick", () => {
    const opening = [decision("lio", "chooseCard"), decision("sae", "chooseCard")];
    expect(rings(html(frameWith("sae", opening), { deadlines: both }))).toEqual(["lio:100", "sae:100"]);
  });
  it("is empty at or past the deadline", () => {
    const past: DeadlineRings = { sae: { at: Date.now() - 1000, days: 1 } };
    expect(rings(html(frameWith("lio", [decision("sae")]), { deadlines: past }))).toEqual(["sae:0"]);
  });
});

describe("the thin banner names whom the game waits on", () => {
  it("says the rival is playing during its play", () => {
    expect(waiting(html(frameWith("lio", [decision("sae")])))).toBe("SAE is playing…");
  });
  it("says it waits for the rival to decide during any other decision", () => {
    expect(waiting(html(frameWith("sae", [decision("lio", "yesNo")])))).toBe("Waiting for LIO to decide…");
  });
  it("names the rival still picking after the viewer's own simultaneous answer", () => {
    expect(waiting(html(frameWith("lio", [decision("sae", "chooseCard")])))).toBe("SAE is playing…");
  });
  it("says both sides are deciding to a spectator during the opening pick", () => {
    const opening = [decision("lio", "chooseCard"), decision("sae", "chooseCard")];
    expect(waiting(html(frameWith("spectator", opening)))).toBe("Both sides are deciding…");
  });
  it("names nobody while the viewer is to move, or on a replay step", () => {
    expect(waiting(html(frameWith("lio", [decision("lio")]), { onAnswer: () => {} }))).toBeUndefined();
    expect(waiting(html(frameWith("spectator", [decision("lio")]), { turnCues: false }))).toBeUndefined();
  });
});
