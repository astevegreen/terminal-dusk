import type { Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { expect } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { createTestSession } from "../../testMode/session.ts";
import { GameScreen } from "../GameScreen.tsx";
import type { GameScreenProps } from "../GameScreen.tsx";

export const frameFor = (viewer: "lio" | "sae" | "spectator"): Frame => {
  const session = createTestSession(() => 0);
  session.setViewer(viewer);
  const frame = session.getSnapshot().frame;
  if (!frame) throw new Error("no frame");
  return frame;
};
export const withPublic = (frame: Frame, change: Partial<Frame["view"]["public"]>): Frame => ({
  ...frame,
  view: { ...frame.view, public: { ...frame.view.public, ...change } },
});
export const props = (frame: Frame, extra: Partial<GameScreenProps> = {}): GameScreenProps => ({
  frame,
  log: [],
  era: null,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  ...extra,
});
export const html = (frame: Frame, extra: Partial<GameScreenProps> = {}): string =>
  renderToString(<GameScreen {...props(frame, extra)} />);
export const over = (winner: Side | null, reason = "turns ran out"): Frame =>
  withPublic(frameFor("lio"), { status: { kind: "over", winner, reason } });

/** Every text must appear in the page. */
export const expectAll = (out: string, texts: string[]): void => {
  for (const text of texts) expect(out).toContain(text);
};
