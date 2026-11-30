// The test page behind cardFace.e2e.ts (#775): the real game-against-the-AI view (VsAiView) on a real frame of the
// six-region game, where the test puts any first-deck card in play, in the Discard or Removed pile, with the waiting
// decision it names, in that card's era's theme, through `window.cardsPage`. So every card of every era is opened
// whole at both sizes without playing a game to reach it. Each change draws at once (flushSync), so the test measures
// the screen straight after.
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { AnswerValue, CardId, Decision, EraId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
  sixRegionMapConfig,
} from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../../src/displayText.ts";
import { createLocalMatch } from "../../src/transport/localMatch.ts";
import type { VsAiSession, VsAiSnapshot } from "../../src/vsAi/session.ts";
import { VsAiView } from "../../src/vsAi/VsAiScreen.tsx";

/** The waiting decision the test may set: the action menu with every action, a placing in every country, or none. */
export type CardsAsk = "menu" | "place" | "order" | null;

/** What the test may change: the hand, the card in play, the piles, the waiting decision and the era (its theme). */
export type CardsChange = {
  hand?: CardId[];
  inPlay?: CardId[];
  discard?: CardId[];
  removed?: CardId[];
  ask?: CardsAsk;
  era?: EraId;
};

export type CardsPage = {
  show: (change: CardsChange) => void;
  /** Every first-deck card, with its era, in the deck's order. */
  cards: { id: CardId; era: EraId }[];
  /** The card whose rules text is longest. */
  longest: CardId;
  /** Every answer the screen has sent. */
  answers: AnswerValue[];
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

const start = firstFrame();
const countries = start.view.public.map?.countries.map((c) => c.id) ?? [];

const DECISIONS: Record<NonNullable<CardsAsk>, Decision> = {
  menu: {
    id: "ask-menu",
    side: "lio",
    kind: "chooseAction",
    options: { points: 3, actions: ["place", "intervene", "realign", "techRace", "pass"], targets: countries },
  },
  place: { id: "ask-place", side: "lio", kind: "placeInfluence", options: { points: 3, countries } },
  order: { id: "ask-order", side: "lio", kind: "rivalEventOrder", options: {} },
};

/** LIO's own state with `hand` as its hand, or as it was. */
const mineWith = (frame: Frame, hand: CardId[] | undefined): Frame["view"]["mine"] =>
  hand === undefined || frame.view.mine === null ? frame.view.mine : { ...frame.view.mine, hand };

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

const page: CardsPage = {
  cards: firstDeckRuleset.cards.map(({ id, era }) => ({ id, era })),
  longest: firstDeckRuleset.cards
    .map(({ id }) => ({ id, length: firstDeckCardRules(id)?.length ?? 0 }))
    .reduce((a, b) => (b.length > a.length ? b : a)).id,
  answers: [],
  show: ({ ask, era, hand, inPlay, discard, removed }) => {
    const frame: Frame = snapshot.frame ?? start;
    let decision = frame.decision;
    if (ask !== undefined) decision = ask === null ? null : DECISIONS[ask];
    const was = frame.view.public;
    const pub = {
      ...was,
      inPlay: inPlay ?? was.inPlay,
      discard: discard ?? was.discard,
      removed: removed ?? was.removed,
    };
    snapshot = {
      ...snapshot,
      era: era ?? snapshot.era,
      frame: { ...frame, decision, view: { ...frame.view, public: pub, mine: mineWith(frame, hand) } },
    };
    flushSync(draw);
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

Object.assign(window, { cardsPage: page });
draw();
