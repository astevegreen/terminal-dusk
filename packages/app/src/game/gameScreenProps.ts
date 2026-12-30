// What the game screen is given (GameScreen.tsx): one frame to draw, display data for its cards, and the page's own
// controls and panels. Display data only; no rules.
import type { AnswerValue, CardId, EraId, Side } from "@terminal-dusk/engine";
import type { Frame, Unavailable } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import type { Pace } from "../audio/useEventSounds.tsx";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import type { CardPoints, CardRules } from "../displayText.ts";
import type { LogLine } from "../eventPresentation.ts";
import type { DeadlineRings } from "../online/matchClock.ts";
import type { CardArt } from "./cardFace.tsx";
import type { EndPanelProps } from "./endPanels.tsx";
import type { Label } from "./regions.tsx";
import type { SeenHand } from "./seenHands.ts";

export type GameScreenProps = {
  frame: Frame;
  /** The session's latest frames, oldest first (game/movePlayer/recentFrames.ts): any skipped before `frame` play. */
  recent?: readonly Frame[] | undefined;
  /** Log lines, oldest first; an entry's card names open the card (#775). */
  log: readonly LogLine[];
  /** The era of the latest eraStarted event the caller has seen, or null. */
  era: EraId | null;
  label: Label;
  /** A card's yes/no question, for the prompt. Display data only. */
  question: CardQuestion;
  /** Whose each card is, so the prompt offers only the plays a card allows. Display data only. */
  affiliation: CardAffiliation;
  /** A card's rules text, shown on the card when it is lifted from the hand strip. Display data only. */
  rules?: CardRules | undefined;
  /** A card's points value, shown on its chip in the hand strip; left out, the chips show names only. Display data. */
  points?: CardPoints | undefined;
  /** A card's picture, shown on its face when it opens (#775); left out, the first deck's pictures that exist
   *  (cardArt.ts), and a placeholder in the card's side colour for the rest. Display data only. */
  art?: CardArt | undefined;
  /** Present: the waiting decision can be answered. Absent: this screen does not ask it. */
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  /**
   * The tutorial coach's reasons (#641, #916): a choice it gives a reason for is shown unavailable, with that reason,
   * above the hand, on a lifted card and on the map. The rules' own reasons (not enough points, a closed region) come
   * from the host on every screen (choiceReasons.ts).
   */
  unavailable?: Unavailable | undefined;
  /** The tutorial's coach leaves the player no intervention to choose now, so the Credibility warning stays quiet. */
  noIntervention?: boolean | undefined;
  /** Test mode's: offer every choice, so the rules refuse it (the coach's reasons still show; Decision (architect), #916). */
  everyChoice?: boolean;
  refusal?: string | null | undefined;
  /** The page's own items, such as Back, New game or a note: the status strip's menu holds them, after Details. */
  menu?: ReactNode;
  /** True when the page around the game has its own h1 (Test mode's): the game then adds none, so the page has one. */
  pageHasTitle?: boolean;
  /** The page's own warning, such as the AI's refused answer, shown in the thin banner. */
  alert?: ReactNode;
  /** The page's own controls at the bottom edge, before the hand strip, in the hand's place: a replay's step
   *  controls (#780). */
  foot?: ReactNode;
  /** A short line in the Details panel's This game section, such as the AI's difficulty (#508). */
  detailsNote?: string;
  /** The page's own lines at the end of the Details panel's This game section, such as a replay's seed check. */
  extraDetails?: ReactNode;
  /** Both sides' hands (a replay, #780): the strip gets a Hands button, before Discard, which opens both in a sheet,
   *  and shows their counts there instead of beside the strip. Left out, no such button. */
  hands?: Readonly<Record<Side, readonly CardId[]>>;
  /** Which new frames sound their events: left out, a live game's; the replay viewer's only its next step. */
  soundPace?: Pace;
  /** An online game's deadline rings around the emblems of the sides to move (#771); left out, none. */
  deadlines?: DeadlineRings | undefined;
  /** False (a replay): no home box pulses and the banner names nobody to wait on (#771). Left out, both show. */
  turnCues?: boolean;
  /** True while the viewer's answer is being sent (online): the banner says so in the question's place. */
  sending?: boolean;
  /** Present: the lead cards and the game's end show as panels over the map (#779), with these buttons and offer.
   *  Left out (a replay), neither shows. */
  endPanels?: EndPanelProps | undefined;
  /** The hands this player was shown (#886), from the events it received: the rival's hand count gets an eye that lists
   *  the cards seen. Left out (a replay, a spectator), no eye. */
  seenHands?: readonly SeenHand[] | undefined;
};
