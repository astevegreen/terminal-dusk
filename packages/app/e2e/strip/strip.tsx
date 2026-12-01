// The test page behind statusStrip.e2e.ts (#770): the real game-against-the-AI view (VsAiView), drawn from a real
// frame of the six-region game, whose waiting decision, log and refusals the test sets through `window.stripPage`.
// So the thin banner is checked with decisions a game reaches only sometimes, and with a clock the test controls.
import { createRoot } from "react-dom/client";
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
} from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../../src/displayText.ts";
import { firstFrame } from "../sixRegionFrame.ts";
import type { VsAiSession, VsAiSnapshot } from "../../src/vsAi/session.ts";
import { VsAiView } from "../../src/vsAi/VsAiScreen.tsx";

/** What the test may change: the waiting decision (by kind), the log and the two refusals. */
export type StripChange = {
  ask?: "yesNo" | "extraPlay" | null;
  log?: string[];
  refusal?: string | null;
  aiRefusal?: string | null;
};

export type StripPage = {
  set: (change: StripChange) => void;
  /** Every answer the screen has sent. */
  answers: AnswerValue[];
};

const BOTH = ["event", "points"] as const;

const DECISIONS: Record<"yesNo" | "extraPlay", Decision> = {
  yesNo: { id: "ask-yes-no", side: "lio", kind: "yesNo", options: {} },
  extraPlay: {
    id: "ask-extra-play",
    side: "lio",
    kind: "extraPlay",
    options: { from: "hand", uses: { own: [...BOTH], rival: ["points"], neutral: [...BOTH] } },
  },
};

const start = firstFrame();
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

const page: StripPage = {
  answers: [],
  set: ({ ask, ...change }) => {
    let { frame } = snapshot;
    if (ask !== undefined) frame = { ...start, decision: ask === null ? null : DECISIONS[ask] };
    snapshot = { ...snapshot, ...change, frame };
    draw();
  },
};

const session: VsAiSession = {
  getSnapshot: () => snapshot,
  subscribe: () => () => undefined,
  answer: (value) => {
    page.answers.push(value);
    return Promise.resolve();
  },
  replay: () => null,
  stop: () => undefined,
};

const element = document.getElementById("root");
if (!element) throw new Error("the test page has no #root element");
const root = createRoot(element);

function draw(): void {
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
}

Object.assign(window, { stripPage: page });
draw();
