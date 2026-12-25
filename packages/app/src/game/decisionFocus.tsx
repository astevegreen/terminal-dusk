// Keyboard play: when a new decision waits for the player, focus moves to its first choice button.
// GameScreen, DecisionRegion and the prompts stay hook-free (their tests call them as plain functions), so the
// hook lives in this wrapper. The rule and the effect are plain functions in decisionFocusRule.ts, tested without a
// DOM library; they are re-exported here.
import type { Decision } from "@terminal-dusk/engine";
import { useEffect, useLayoutEffect, useRef } from "react";
import { applyDecisionFocus } from "./decisionFocusRule.ts";
import { keepFocus } from "./focusKeeper.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";

export {
  ANY_CHIP,
  applyDecisionFocus,
  FIRST_CHOICE,
  MAP_CHOICE,
  shouldFocusDecision,
  STRIP_CHIP,
} from "./decisionFocusRule.ts";
export type { FocusRoot } from "./decisionFocusRule.ts";

type DecisionId = Decision["id"];

/** An era's scoring walk or its next era's event (#1106), while it shows: the keyboard is on its button, and the decision waits (#785). A move playing
 *  (its Skip shows, #885) holds the decision back too, and the move player gives the focus when the move ends. */
const WALK =
  '[data-testid="scoring-card"], [data-testid="scoring-total"], [data-testid="era-event"], [data-testid="move-skip"]';

/** The game screen, plus moving focus to each new decision's first choice. A plain div, so no new look. */
export function FocusingGameScreen(props: Readonly<GameScreenProps>) {
  const root = useRef<HTMLDivElement>(null);
  const previousId = useRef<DecisionId | null>(null);
  const decision = props.frame.decision;
  const canAnswer = props.onAnswer !== undefined;
  // The game starts with the page holding focus until the first decision comes (the AI may move first, a second or
  // more on a slow device: B21, #1041): Menu, always on the screen, takes it, and the decision's effect moves it on.
  useLayoutEffect(() => {
    const doc = root.current?.ownerDocument;
    if (doc?.activeElement === null || doc?.activeElement === doc?.body) {
      root.current?.querySelector<HTMLElement>(".game-menu-button")?.focus({ preventScroll: true });
    }
  }, []);
  useEffect(() => {
    // A decision that comes during the walk gets the focus from ScoringHold, when the walk closes (#851).
    const walking = root.current?.querySelector(WALK) != null;
    previousId.current = walking
      ? (decision?.id ?? null)
      : applyDecisionFocus(previousId.current, decision, canAnswer, root.current);
  }, [decision, canAnswer]);
  // When the focused control goes away, focus never waits on the page (#1041).
  const waits = useRef(false);
  waits.current = canAnswer && decision !== null;
  useEffect(() => {
    const el = root.current;
    return el === null ? undefined : keepFocus(el, () => waits.current);
  }, []);
  return (
    <div ref={root}>
      <GameScreen {...props} />
    </div>
  );
}
