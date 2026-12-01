// The game screen: one whole game drawn from one frame, laid out for a phone held sideways (844x390; L1, #464;
// docs/design/screen-layout.md). The map fills the screen (L5, #485) and everything else floats over it. Along the
// top a status strip (statusStrip.tsx), and under it a thin banner with the waiting decision's question or the newest
// log line (thinBanner.tsx, #770). Along the bottom the hand strip (L6, #486), with each card's choices on it when it
// is lifted, and above it the answers that are neither cards nor countries; the countries a decision asks for glow on
// the map (L7, #487). The log and the Details panel are drawers from the right (drawers.tsx), opened by the Log
// button on the hand strip and from the menu. The replay viewer draws each recorded step on it as a spectator would
// see it (#493). It renders from its props alone (HandStrip holds the lifted card, GamePanels what is open), so it
// stays hook-free. The new events of the frame it draws are heard from here (#645), so every screen that shows a game
// sounds them, and has the Mute button at the hand strip's right end (#646).
import type { AnswerValue, CardId, EraId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import { MuteButton } from "../audio/soundControls.tsx";
import { EventSounds } from "../audio/useEventSounds.tsx";
import type { Pace } from "../audio/useEventSounds.tsx";
import { countryChoices, countryNames } from "../countryChoices.ts";
import { gameOverText } from "../displayText.ts";
import { decisionPrompts } from "../decisionPrompts.tsx";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import "./map/mapTheme.css";
import "./gameScreen.css";
import "./map/mapList.css";
import "./handStrip.css";
import "./decisionBanner.css";
import { LiftedCard, StripCounts, chipsOf, pilesOf } from "./handCards.tsx";
import { Abilities } from "./abilities.tsx";
import { Drawers } from "./drawers.tsx";
import { HandStrip } from "./handStrip.tsx";
import { LogButton } from "./logButton.tsx";
import { GameMenu } from "./menu.tsx";
import { GamePanels } from "./panels.tsx";
import { Contingency, Era, MapArea, Opponent, Region, Table, ThisGame } from "./regions.tsx";
import type { Label } from "./regions.tsx";
import { StatusStrip } from "./statusStrip.tsx";
import { themeFor } from "./themes/eraTheme.ts";
import { ThinBanner } from "./thinBanner.tsx";
import { waitingText } from "./turnCues.ts";
import type { DeadlineRings } from "../online/matchClock.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import type { Choice } from "../promptChoices.tsx";

export type GameScreenProps = {
  frame: Frame;
  /** Log lines, oldest first. */
  log: string[];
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
  /** Present: the waiting decision can be answered. Absent: this screen does not ask it. */
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  /**
   * Left out: every choice can be tapped. Given (the tutorial, #641): a choice whose answer it refuses is shown
   * disabled, above the hand, on a lifted card and on the map.
   */
  allows?: ((value: AnswerValue) => boolean) | undefined;
  refusal?: string | null | undefined;
  /** The page's own items, such as Back, New game or a note: the status strip's menu holds them, after Details. */
  menu?: ReactNode;
  /** The page's own warning, such as the AI's refused answer, shown in the thin banner. */
  alert?: ReactNode;
  /** The page's own controls at the bottom edge, before the hand strip: a replay's step controls. */
  foot?: ReactNode;
  /** A short line in the Details panel's head, beside its title, such as the AI's difficulty (#508). In the head, so
   *  the panel is no taller and still fits a 390 px screen unscrolled. */
  detailsNote?: string;
  /** The page's own part of the Details panel, before the rest, such as the replay's two hands (#493). */
  extraDetails?: ReactNode;
  /** Which new frames sound their events: left out, a live game's; the replay viewer's only its next step. */
  soundPace?: Pace;
  /** An online game's deadline rings around the emblems of the sides to move (#771); left out, none. */
  deadlines?: DeadlineRings | undefined;
  /** False (a replay): no home box pulses and the banner names nobody to wait on (#771). Left out, both show. */
  turnCues?: boolean;
};

type PromptData = Pick<GameScreenProps, "frame" | "label" | "question" | "affiliation" | "allows">;

/** No country to pick: one shared empty list, so the map's `memo` sees the same value from frame to frame. */
const NO_CHOICES: readonly Choice[] = [];

/** The choices, with each one `allows` refuses marked disabled; the same list when there is no `allows`. */
function withAllows(choices: readonly Choice[], allows: GameScreenProps["allows"]): readonly Choice[] {
  if (allows === undefined || choices.length === 0) return choices;
  return choices.map((c): Choice => (allows(c.value) ? c : { ...c, disabled: true }));
}

/** The props every prompt on the screen shares, from the frame and the display data. */
function shared({ frame, label, question, affiliation, allows }: Readonly<PromptData>) {
  const hand = frame.view.mine?.hand ?? [];
  const known = frame.view.mine?.knowledge ?? [];
  const country = countryNames(frame.view.public.map);
  return { hand, known, label, country, stack: frame.view.public.stack, question, affiliation, allows };
}

/**
 * The waiting decision drawn in one of its places: its question for the thin banner, or the choices above the hand
 * strip that use no card in the hand and name no country (#770); nothing when this screen has none to answer.
 */
function waitingPrompt(data: PromptData, onAnswer: GameScreenProps["onAnswer"], place: "thin" | "banner"): ReactNode {
  const waiting = data.frame.decision;
  if (!waiting || !onAnswer) return null;
  const Prompt = decisionPrompts[waiting.kind];
  return <Prompt key={waiting.id} decision={waiting} {...shared(data)} place={place} onAnswer={onAnswer} />;
}

/** The waiting decision's choices for one card, drawn on that card when it is lifted; nothing when none waits. */
function CardChoices({
  card,
  onAnswer,
  ...data
}: Readonly<PromptData & { card: CardId; onAnswer: GameScreenProps["onAnswer"] }>) {
  const waiting = data.frame.decision;
  if (!waiting || !onAnswer) return null;
  const Prompt = decisionPrompts[waiting.kind];
  return <Prompt decision={waiting} {...shared(data)} place={{ card }} onAnswer={onAnswer} />;
}

export function GameScreen({
  frame,
  log,
  era,
  label,
  question,
  affiliation,
  rules,
  points,
  onAnswer,
  allows,
  refusal,
  menu,
  alert,
  foot,
  detailsNote,
  extraDetails,
  soundPace,
  deadlines,
  turnCues = true,
}: Readonly<GameScreenProps>) {
  const data = { frame, label, question, affiliation, allows };
  const pub = frame.view.public;
  const chips = chipsOf(frame.view.mine?.hand ?? [], label, points, affiliation);
  // The countries the waiting decision lets this screen pick, which glow on the map (L7, #487).
  const waiting = onAnswer === undefined ? null : frame.decision;
  const choices = withAllows(waiting ? countryChoices(waiting, countryNames(pub.map)) : NO_CHOICES, allows);
  return (
    // A game with no map gives its map box only its one line (gameScreen.css).
    <div className={pub.map === undefined ? "game game-no-map" : "game"} data-theme={themeFor(pub.era ?? era)}>
      {/* Shown only on a screen taller than it is wide (gameScreen.css): the same layout, held the wrong way. */}
      <p className="game-rotate-hint">Turn your phone sideways to play.</p>
      <EventSounds frame={frame} pace={soundPace} />
      <GamePanels waitingId={frame.decision?.id ?? null}>
        <StatusStrip frame={frame} era={era} menu={<GameMenu>{menu}</GameMenu>} deadlines={deadlines} />
        <ThinBanner
          log={log}
          question={waitingPrompt(data, onAnswer, "thin")}
          refusal={refusal}
          alert={alert}
          result={pub.status.kind === "over" ? gameOverText(pub.status) : null}
          waiting={turnCues ? waitingText(frame.viewer, pub) : null}
        />
        {/* The Details panel holds one line of what a phone's strip cannot show, the rival's hand size, the cards in
            play, the discard pile, the Contingency decks and the sides' special abilities, with the era in its head. */}
        <Drawers
          log={log}
          detailsEra={<Era pub={pub} era={era} />}
          detailsNote={detailsNote}
          details={
            <>
              {extraDetails}
              <ThisGame frame={frame} />
              <Opponent frame={frame} />
              <Table pub={pub} label={label} />
              <Contingency pub={pub} />
              <Abilities pub={pub} />
            </>
          }
        />
        <MapArea frame={frame} choices={choices} onAnswer={onAnswer} homePulse={turnCues} />
        {/* Takes no room when it is empty (decisionBanner.css). */}
        <Region id="decision" title="Decision" className="game-banner">
          {waitingPrompt(data, onAnswer, "banner")}
        </Region>
        {/* The bottom edge, the whole width of the screen: the page's own controls, then the hand strip, with the
            Discard and Removed buttons after the cards and the Log and Mute buttons at its right end. */}
        <div className="game-bottom">
          {foot}
          <HandStrip
            chips={chips}
            piles={pilesOf(pub, label, points, affiliation)}
            renderPileCard={(chip) => <LiftedCard chip={chip} rules={rules} />}
            counts={<StripCounts frame={frame} />}
            end={
              <>
                <LogButton />
                <MuteButton />
              </>
            }
          >
            {chips.map((chip) => (
              <LiftedCard key={chip.card} chip={chip} rules={rules}>
                <CardChoices card={chip.card} onAnswer={onAnswer} {...data} />
              </LiftedCard>
            ))}
          </HandStrip>
        </div>
      </GamePanels>
    </div>
  );
}
