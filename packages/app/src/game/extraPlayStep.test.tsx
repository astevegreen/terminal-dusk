import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createTestSession } from "../testMode/session.ts";
import { GameScreen } from "./GameScreen.tsx";

// The extra play's question names the step the frame's own track gives it, so a map that renames it shows the new name
// (the prompt's text is in decisionPrompts.test.tsx; this checks the screen passes the frame's step to it).
it("asks for the extra play by the name its map gives the step, taken from the frame's track", () => {
  const session = createTestSession(() => 0);
  session.setViewer("lio");
  const base = session.getSnapshot().frame;
  if (!base) throw new Error("no frame");
  const steps = ["Networks and Orbit", "AI", "Orbital Strike", "Quantum Computing"].map((name, i) => ({
    name,
    cost: i + 1,
  }));
  const pub = base.view.public;
  const map = { ...pub.map!, techRace: { steps, success: 4, escalateAt: 3 } };
  const techRace = { marker: 0, attempted: [], reached: [], bonus: [] };
  const uses = { own: ["points" as const], rival: ["points" as const], neutral: ["points" as const] };
  const decision = {
    id: "d9",
    side: "lio" as const,
    kind: "extraPlay" as const,
    options: { from: "hand" as const, uses },
  };
  const frame: Frame = { ...base, view: { ...base.view, public: { ...pub, map, techRace } }, decision };
  const out = renderToString(
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      onAnswer={() => {}}
    />,
  );
  expect(out).toContain("LIO: Orbital Strike extra play, or pass");
  expect(out).not.toContain("Hypersonics");
});
