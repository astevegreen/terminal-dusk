// The test page behind statusStrip.e2e.ts (#770): the real game-against-the-AI view (VsAiView), drawn from a real
// frame of the six-region game (../vsAiPage.tsx), whose waiting decision, log and refusals the test sets through
// `window.stripPage`.
// So the thin banner is checked with decisions a game reaches only sometimes, and with a clock the test controls.
import type { AnswerValue, Decision } from "@terminal-dusk/engine";
import { mountVsAiPage } from "../vsAiPage.tsx";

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

const view = mountVsAiPage();
const start = view.start;

const page: StripPage = {
  answers: view.answers,
  set: ({ ask, ...change }) => {
    const snapshot = view.snapshot();
    let { frame } = snapshot;
    if (ask !== undefined) frame = { ...start, decision: ask === null ? null : DECISIONS[ask] };
    view.set({ ...snapshot, ...change, frame });
  },
};

Object.assign(window, { stripPage: page });
