// The test page behind turnCues.e2e.ts (#771): the real game screen, drawn from a real frame of the six-region game,
// set through `window.turnPage` to your turn, the rival's turn, the turn's opening pick or the wait after your own
// pick, with or without an online deadline on both sides. The deadlines are set from the page's clock, which the
// test controls.
import { createRoot } from "react-dom/client";
import type { Decision, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import {
  firstDeckCardName,
  firstDeckCardQuestion,
  firstDeckCardRules,
  firstDeckRuleset,
  sixRegionMapConfig,
} from "@terminal-dusk/host/first-deck";
import { pointsOf } from "../../src/displayText.ts";
import { GameScreen } from "../../src/game/GameScreen.tsx";
import type { DeadlineRings } from "../../src/online/matchClock.ts";
import { createLocalMatch } from "../../src/transport/localMatch.ts";

/** Whose turn the page shows. */
export type TurnState = "mine" | "rival" | "opening" | "picked";

export type TurnPage = {
  /** Shows `state`; `deadlineLeft` given, both sides' deadlines fall that share of a 3-day deadline from now. */
  set: (state: TurnState, deadlineLeft?: number) => void;
};

const DAY = 86_400_000;
const BOTH = ["event", "points"] as const;
const play = (side: Side): Decision => ({
  id: `play-${side}`,
  side,
  kind: "playCardAs",
  options: { from: "hand", uses: { own: [...BOTH], rival: ["points"], neutral: [...BOTH] } },
});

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
const opening = start.view.public.pending;

/** The frame for `state`: the opening pick is the game's own first frame. */
const PENDING: Record<TurnState, Decision[]> = {
  opening,
  picked: opening.filter((d) => d.side === "sae"),
  mine: [play("lio")],
  rival: [play("sae")],
};

function frameFor(state: TurnState): Frame {
  const pending = PENDING[state];
  const decision = pending.find((d) => d.side === "lio") ?? null;
  return { ...start, decision, view: { ...start.view, public: { ...start.view.public, pending } } };
}

const element = document.getElementById("root");
if (!element) throw new Error("the test page has no #root element");
const root = createRoot(element);

function draw(state: TurnState, deadlineLeft?: number): void {
  const at = deadlineLeft === undefined ? 0 : Date.now() + Math.round(deadlineLeft * 3 * DAY);
  const deadlines: DeadlineRings | undefined =
    deadlineLeft === undefined ? undefined : { lio: { at, days: 3 }, sae: { at, days: 3 } };
  root.render(
    <main className="game-page">
      <GameScreen
        frame={frameFor(state)}
        log={[]}
        era="era-1"
        label={firstDeckCardName}
        question={firstDeckCardQuestion}
        rules={firstDeckCardRules}
        points={pointsOf(firstDeckRuleset)}
        affiliation={(id) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation}
        onAnswer={() => undefined}
        deadlines={deadlines}
      />
    </main>,
  );
}

const page: TurnPage = { set: draw };
Object.assign(window, { turnPage: page });
draw("opening");
