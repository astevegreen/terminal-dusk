// The Details panel's era line (#674): a phone's status strip shows the era only in short (#770), so the panel names
// it in full, with the same words and the same fallback as the strip's whole sentence for a screen reader (#669).
import type { EraId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createTestSession } from "../testMode/session.ts";
import { GameScreen } from "./GameScreen.tsx";

/** A real frame with its era set to `frameEra`, or taken out. */
const frameIn = (viewer: "lio" | "spectator", frameEra: EraId | undefined): Frame => {
  const session = createTestSession(() => 0);
  session.setViewer(viewer);
  const frame = session.getSnapshot().frame;
  if (!frame) throw new Error("no frame");
  const pub = { ...frame.view.public };
  if (frameEra === undefined) delete pub.era;
  else pub.era = frameEra;
  return { ...frame, view: { ...frame.view, public: pub } };
};

/** The era line as the status bar and as the Details panel draw it, on one whole game screen. */
const eraLines = (frame: Frame, era: EraId | null): { bar: string | undefined; details: string | undefined } => {
  const out = renderToString(
    <GameScreen
      frame={frame}
      log={[]}
      era={era}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
    />,
  );
  const status = /data-testid="status-bar"[^]*?<\/section>/.exec(out)?.[0] ?? "";
  const panel = /<dialog[^>]*class="game-drawer game-details"[^]*?(?=<section aria-label="Map")/.exec(out)?.[0] ?? "";
  return {
    // The whole sentences the status keeps for a screen reader: viewer, plays, then the era.
    bar: [...status.matchAll(/<span class="sr-only">([^<]*)<\/span>/g)][2]?.[1],
    details: /data-testid="era"[^>]*><p>([^<]*)<\/p>/.exec(panel)?.[1],
  };
};

describe("the Details panel's era line (#674)", () => {
  it.each([
    ["the frame's era", "era-1", null, "The Thaw (Era 1, 1991–2001)"],
    ["the era of a seen eraStarted event, over the frame's", "era-1", "era-3", "The Fracture (Era 3, 2008–2025)"],
    ["a seen event's era when the frame has none", undefined, "era-2", "The Shock (Era 2, 2001–2008)"],
    ["an era id it has no text for, as it is", "late", null, "late"],
  ] as const)("says what the status bar says: %s", (_name, frameEra, seen, words) => {
    expect(eraLines(frameIn("lio", frameEra), seen)).toEqual({ bar: words, details: words });
  });

  it("hides the era line when neither the frame nor a seen event names one", () => {
    expect(eraLines(frameIn("lio", undefined), null)).toEqual({ bar: undefined, details: undefined });
    expect(
      renderToString(
        <GameScreen
          frame={frameIn("lio", undefined)}
          log={[]}
          era={null}
          label={cardName}
          question={cardQuestion}
          affiliation={cardAffiliation}
        />,
      ),
    ).not.toContain("Era not shown yet");
  });

  it("names the era for a spectator too", () => {
    expect(eraLines(frameIn("spectator", "era-2"), null).details).toBe("The Shock (Era 2, 2001–2008)");
  });
});
