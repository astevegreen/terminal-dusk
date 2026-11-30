// What the e2e test pages share (strip/strip.tsx, #770; cards/cards.tsx, #775): the real game-against-the-AI view
// (VsAiView), drawn from a real first frame of the six-region game, LIO's, with a snapshot the page changes as its
// test asks. Answers are recorded, never played, so the screen shows exactly what the test set.
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { AnswerValue } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
  sixRegionMapConfig,
} from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../src/displayText.ts";
import { createLocalMatch } from "../src/transport/localMatch.ts";
import type { VsAiSession, VsAiSnapshot } from "../src/vsAi/session.ts";
import { VsAiView } from "../src/vsAi/VsAiScreen.tsx";

export type VsAiPage = {
  /** LIO's first frame of a seeded six-region game. */
  start: Frame;
  /** Every answer the screen has sent. */
  answers: AnswerValue[];
  snapshot: () => VsAiSnapshot;
  /** Draws `next`; `now` draws it before returning (flushSync), so the test can measure the screen straight after. */
  set: (next: VsAiSnapshot, now?: boolean) => void;
};

function firstFrame(): Frame {
  const made = createLocalMatch(firstDeckRuleset, sixRegionMapConfig(), "0123456789abcdef", () => 0);
  if (!made.ok) throw new Error(made.error.code);
  let frame: Frame | null = null;
  made.value.transportFor("lio").subscribe((f) => {
    frame = f;
  });
  if (frame === null) throw new Error("no frame");
  return frame;
}

/** Mounts the view in the page's #root with no decision waiting, era 1, and returns its handle. */
export function mountVsAiPage(): VsAiPage {
  const start = firstFrame();
  const answers: AnswerValue[] = [];
  let snapshot: VsAiSnapshot = {
    human: "lio",
    tier: "medium",
    frame: { ...start, decision: null },
    log: [],
    era: "era-1",
    refusal: null,
    aiRefusal: null,
    replayReady: false,
  };
  const session: VsAiSession = {
    getSnapshot: () => snapshot,
    subscribe: () => () => undefined,
    answer: (value) => {
      answers.push(value);
      return Promise.resolve();
    },
    replay: () => null,
    stop: () => undefined,
  };
  const element = document.getElementById("root");
  if (!element) throw new Error("the test page has no #root element");
  const root = createRoot(element);
  const draw = (): void =>
    root.render(
      <VsAiView
        snapshot={snapshot}
        session={session}
        onNewGame={() => undefined}
        label={firstDeckCardName}
        question={firstDeckCardQuestion}
        rules={firstDeckCardRules}
        affiliation={(id) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation}
        points={pointsOf(firstDeckRuleset)}
      />,
    );
  draw();
  return {
    start,
    answers,
    snapshot: () => snapshot,
    set: (next, now = false) => {
      snapshot = next;
      if (now) flushSync(draw);
      else draw();
    },
  };
}
