// The test page behind statusStrip.e2e.ts (#770): the real game-against-the-AI view (VsAiView), drawn from a real
// frame of the six-region game (../vsAiPage.tsx), whose waiting decision, log and refusals the test sets through
// `window.stripPage`.
// So the thin banner is checked with decisions a game reaches only sometimes, and with a clock the test controls.
import type { AnswerValue, Decision, EraId } from "@terminal-dusk/engine";
import { mountVsAiPage } from "../vsAiPage.tsx";

/** What the test may change: the waiting decision (by kind), the log and the two refusals. */
export type StripChange = {
  ask?: "yesNo" | "extraPlay" | null;
  log?: string[];
  refusal?: string | null;
  aiRefusal?: string | null;
  /** The era the game shows, which picks the theme (#783: the map's text is checked in each era's theme). */
  era?: EraId;
  /** LIO's hand emptied, its count too (#785: an empty hand, which no Era 1 game reaches). */
  emptyHand?: boolean;
  /** The deck's count (#785: an empty deck, which no Era 1 game reaches). */
  deck?: number;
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
  set: ({ ask, era, emptyHand, deck, ...change }) => {
    const snapshot = view.snapshot();
    let { frame } = snapshot;
    if (ask !== undefined) frame = { ...start, decision: ask === null ? null : DECISIONS[ask] };
    // The theme comes from the frame's public era (GameScreen.tsx), so the era is written there too.
    if (era !== undefined && frame !== null)
      frame = { ...frame, view: { ...frame.view, public: { ...frame.view.public, era } } };
    if (emptyHand && frame !== null) {
      const { mine, counts } = frame.view;
      const hands = { ...counts.hands, lio: 0 };
      frame = { ...frame, view: { ...frame.view, mine: mine && { ...mine, hand: [] }, counts: { ...counts, hands } } };
    }
    if (deck !== undefined && frame !== null)
      frame = { ...frame, view: { ...frame.view, counts: { ...frame.view.counts, deck } } };
    view.set({ ...snapshot, ...change, ...(era === undefined ? {} : { era }), frame });
  },
};

Object.assign(window, { stripPage: page });
