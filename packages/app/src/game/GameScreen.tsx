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
import type { AnswerValue, CardId, Decision, EraId, Side } from "@terminal-dusk/engine";
import type { Frame, Unavailable } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import { MuteButton } from "../audio/soundControls.tsx";
import { EventSounds } from "../audio/useEventSounds.tsx";
import type { Pace } from "../audio/useEventSounds.tsx";
import { countryNames } from "../countryChoices.ts";
import { extraPlayStep as extraPlayStepOf, techViewOf } from "./techRace.ts";
import { gameOverText } from "../displayText.ts";
import { askingCard, decisionPrompts } from "../decisionPrompts.tsx";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import "./typeScale.css";
import "./map/mapTheme.css";
import "./gameScreen.css";
import "./map/mapList.css";
import "./handStrip.css";
import "./decisionBanner.css";
import { firstDeckArt } from "./cardArt.ts";
import { mapChoices, reasonsFor } from "./choiceReasons.ts";
import { CardFace, CloseCard } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { StripCounts, chipsOf, handsPileOf, pilesOf } from "./handCards.tsx";
import { handPointsOf } from "./handPoints.ts";
import { Abilities } from "./abilities.tsx";
import { TechRaceDetails } from "./techSteps.tsx";
import { ASKS_COUNTRIES, asksForHandCards, playedCardOf } from "./choicePlaces.ts";
import { AskingCard } from "./askingCard.tsx";
import { Drawers } from "./drawers.tsx";
import { GameOverPanel, OpeningPanel } from "./endPanels.tsx";
import type { EndPanelProps } from "./endPanels.tsx";
import { ContingencyDraw } from "./contingencyDraw.tsx";
import { ContingencyStacks } from "./contingencyStacks.tsx";
import { HandStrip } from "./handStrip.tsx";
import { LogButton } from "./logButton.tsx";
import { GameMenu } from "./menu.tsx";
import { CrisisBanner } from "./movePlayer/crisisBanner.tsx";
import { MovePlayer } from "./movePlayer/MovePlayer.tsx";
import { GamePanels } from "./panels.tsx";
import { MapChoices, PlayedCard, PlayedCardState } from "./playedCard.tsx";
import type { Intervene } from "./playedCard.tsx";
import { Contingency, MapArea, MapKey, Records, Region, ThisGame } from "./regions.tsx";
import type { Label } from "./regions.tsx";
import { ScoringHold, ScoringPanels } from "./ScoringWalk.tsx";
import { PlayedCardLarge } from "./playedCardLarge.tsx";
import { RevealPanel } from "./revealPanel.tsx";
import type { SeenHand } from "./seenHands.ts";
import { SeenEye, seenPile } from "./seenHandsSheet.tsx";
import { StatusStrip } from "./statusStrip.tsx";
import { themeFor } from "./themes/eraTheme.ts";
import { ThinBanner } from "./thinBanner.tsx";
import { MoveNotes } from "./lastingChips.tsx";
import { waitingText } from "./turnCues.ts";
import type { DeadlineRings } from "../online/matchClock.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import type { LogLine } from "../eventPresentation.ts";
import type { Choice } from "../promptChoices.tsx";

export type GameScreenProps = {
  frame: Frame;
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
  /** Test mode's: offer every choice, so the rules refuse it (the coach's reasons still show; Decision (architect), #916). */
  everyChoice?: boolean;
  refusal?: string | null | undefined;
  /** The page's own items, such as Back, New game or a note: the status strip's menu holds them, after Details. */
  menu?: ReactNode;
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
  /** Present: the opening picks and the game's end show as panels over the map (#779), with these buttons and offer.
   *  Left out (a replay), neither shows. */
  endPanels?: EndPanelProps | undefined;
  /** The hands this player was shown (#886), from the events it received: the rival's hand count gets an eye that lists
   *  the cards seen. Left out (a replay, a spectator), no eye. */
  seenHands?: readonly SeenHand[] | undefined;
};

type PromptData = Pick<
  GameScreenProps,
  "frame" | "label" | "question" | "affiliation" | "unavailable" | "everyChoice" | "points" | "rules" | "art"
> & {
  /** The card in play, when it is shown open with the waiting decision's buttons (#775). */
  played: CardId | undefined;
  /** The points a card in the viewer's hand gives now (#914), for "Spend 3 points"; `points` is the printed value. */
  handPoints: CardPoints | undefined;
};

/** No country to pick: one shared empty list, so the map's `memo` sees the same value from frame to frame. */
const NO_CHOICES: readonly Choice[] = [];

/** The decisions whose answers sit on the decision card with the card that asks (#776). */
const ON_DECISION_CARD: ReadonlySet<Decision["kind"]> = new Set(["yesNo", "extraPlay", "realign", "discardCards"]);

/** The card that asks, as the button on the decision card that opens it whole; none when no card's effect asks. */
function askingButton({ frame, label, affiliation, points, rules, art }: Readonly<PromptData>): ReactNode {
  const waiting = frame.decision;
  const card = waiting && ON_DECISION_CARD.has(waiting.kind) ? askingCard(frame.view.public.stack) : undefined;
  const chip = card === undefined ? undefined : chipsOf([card], label, points, affiliation)[0];
  return chip && <AskingCard key={chip.card} chip={chip} rules={rules} art={art} />;
}

/** The props every prompt on the screen shares, from the frame and the display data. */
function shared(data: Readonly<PromptData>) {
  const { frame, label, question, affiliation, played, rules } = data;
  const unavailable = reasonsFor(frame, data.unavailable, data.everyChoice);
  const hand = frame.view.mine?.hand ?? [];
  const known = frame.view.mine?.knowledge ?? [];
  const country = countryNames(frame.view.public.map);
  const stack = frame.view.public.stack;
  const asking = askingButton(data);
  const points = data.handPoints;
  const tech = techViewOf(frame.view.public);
  const extraPlayStep = tech ? extraPlayStepOf(tech) : undefined;
  return {
    hand,
    known,
    label,
    country,
    stack,
    question,
    affiliation,
    unavailable,
    points,
    played,
    rules,
    asking,
    extraPlayStep,
  };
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

/** The waiting decision's choices for one card, drawn on that card when it is open; nothing when none waits. */
function CardChoices({
  card,
  onAnswer,
  intervene,
  ...data
}: Readonly<PromptData & { card: CardId; onAnswer: GameScreenProps["onAnswer"]; intervene?: Intervene }>) {
  const waiting = data.frame.decision;
  if (!waiting || !onAnswer) return null;
  const Prompt = decisionPrompts[waiting.kind];
  return <Prompt decision={waiting} {...shared(data)} place={{ card }} onAnswer={onAnswer} intervene={intervene} />;
}

/** The game screen, with each newer frame's events played one at a time first (MovePlayer, #885) and an era's scoring
 *  walked before a newer frame shows (ScoringHold, #777). */
export function GameScreen(props: Readonly<GameScreenProps>) {
  const { frame, log, era, label, soundPace = "live" } = props;
  const view = <GameScreenView {...props} />;
  return (
    <MovePlayer
      frame={frame}
      label={label}
      pace={soundPace}
      walks={soundPace === "live"}
      answers={props.onAnswer !== undefined}
    >
      {/* A replay (the step pace) steps through the recorded moves itself, so it does not walk the scoring. */}
      {soundPace === "step" ? (
        view
      ) : (
        <ScoringHold frame={frame} log={log} era={era}>
          {view}
        </ScoringHold>
      )}
    </MovePlayer>
  );
}

/** `walking` and `panelsFor` come from ScoringHold (its Held type says what they do; #785). */
function GameScreenView({
  frame,
  log,
  era,
  label,
  question,
  affiliation,
  rules,
  points,
  art = firstDeckArt,
  onAnswer,
  unavailable,
  everyChoice = false,
  refusal,
  menu,
  alert,
  foot,
  detailsNote,
  extraDetails,
  hands,
  soundPace,
  deadlines,
  turnCues = true,
  endPanels,
  seenHands,
  walking = false,
  panelsFor = null,
}: Readonly<GameScreenProps & { walking?: boolean; panelsFor?: string | null }>) {
  const pub = frame.view.public;
  // The viewer's own cards show the points they give now, and why when not printed (#914); every other card, printed.
  const own = handPointsOf(frame, points, label);
  const chips = chipsOf(frame.view.mine?.hand ?? [], label, own.points, affiliation, own.why);
  // The countries the waiting decision lets this screen pick, which glow on the map (L7, #487).
  const waiting = onAnswer === undefined ? null : frame.decision;
  const played = playedCardOf(frame, waiting);
  const playedChip = played === undefined ? undefined : chipsOf([played], label, points, affiliation)[0];
  const handPoints = own.points;
  const data = {
    frame,
    label,
    question,
    affiliation,
    unavailable,
    everyChoice,
    points,
    played,
    handPoints,
    rules,
    art,
  };
  const choices = waiting
    ? mapChoices(frame, waiting, countryNames(pub.map), reasonsFor(frame, unavailable, everyChoice), everyChoice)
    : NO_CHOICES;
  const handChoices = asksForHandCards(waiting);
  const seen = seenPile(seenHands ?? [], frame.viewer, frame.seq, label, points, affiliation);
  return (
    // A game with no map gives its map box only its one line (gameScreen.css).
    <div className={pub.map === undefined ? "game game-no-map" : "game"} data-theme={themeFor(pub.era ?? era)}>
      {/* Shown only on a screen taller than it is wide (gameScreen.css): the same layout, held the wrong way. */}
      <p className="game-rotate-hint">Turn your phone sideways to play.</p>
      <EventSounds frame={frame} pace={soundPace} />
      <GamePanels waitingId={frame.decision?.id ?? panelsFor}>
        <PlayedCardState waitingId={waiting?.id ?? null}>
          <StatusStrip
            frame={frame}
            era={era}
            menu={<GameMenu>{menu}</GameMenu>}
            deadlines={deadlines}
            walking={walking}
          />
          <CrisisBanner />
          <ThinBanner
            log={log}
            question={waitingPrompt(data, onAnswer, "thin")}
            refusal={refusal}
            alert={alert}
            result={pub.status.kind === "over" ? gameOverText(pub.status) : null}
            waiting={turnCues ? waitingText(frame.viewer, pub) : null}
            walking={walking}
          />
          <MoveNotes frame={frame} label={label} />
          {/* The Details panel (#780): This game (the era, the opponent, the difficulty, the deck, the cards in play and
            what the page adds), the lasting records, the Contingency decks, the abilities and the map's key. */}
          <Drawers
            log={log}
            details={
              <>
                <ThisGame frame={frame} era={era} label={label} note={detailsNote} walking={walking}>
                  {extraDetails}
                </ThisGame>
                <Records pub={pub} />
                <Contingency pub={pub} />
                <TechRaceDetails pub={pub} />
                <Abilities pub={pub} />
                <MapKey />
              </>
            }
          />
          {/* With the card in play open, the action menu's countries glow only after its "Intervene" (#775). */}
          <MapChoices
            choices={choices}
            none={NO_CHOICES}
            hideUntilIntervene={played !== undefined && waiting?.kind === "chooseAction"}
            render={(shown) => <MapArea frame={frame} choices={shown} onAnswer={onAnswer} homePulse={turnCues} />}
          />
          {/* An era's scoring walks region by region over the map (#777; ScoringHold holds the frame). */}
          <ScoringPanels />
          {/* A hand shown to this player holds the move and opens here until it is closed (#886). */}
          <RevealPanel label={label} points={points} affiliation={affiliation} rules={rules} art={art} />
          {/* The card a Contingency draw turns over, in the middle, while its beat plays (#888). */}
          <ContingencyDraw />
          {/* The card being played, large, while its beat plays; it then folds into the card in play's tab (#891). */}
          <PlayedCardLarge
            label={label}
            points={points}
            handPoints={own.points}
            handWhy={own.why}
            affiliation={affiliation}
            rules={rules}
            art={art}
          />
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
              piles={[
                ...(hands === undefined ? [] : [handsPileOf(hands, label, points, affiliation)]),
                ...pilesOf(pub, label, points, affiliation),
              ]}
              chipOf={(card) => chipsOf([card], label, points, affiliation)[0]!}
              renderPileCard={(chip) => (
                <CardFace chip={chip} rules={rules} art={art}>
                  <CloseCard />
                </CardFace>
              )}
              stacks={<ContingencyStacks pub={pub} />}
              sheets={seen === null ? undefined : [seen]}
              counts={hands === undefined ? <StripCounts frame={frame} eye={seen && <SeenEye pile={seen} />} /> : null}
              end={
                <>
                  <LogButton />
                  <MuteButton />
                </>
              }
            >
              {chips.map((chip) => (
                <CardFace key={chip.card} chip={chip} rules={rules} art={art}>
                  {handChoices ? <CardChoices card={chip.card} onAnswer={onAnswer} {...data} /> : <CloseCard />}
                </CardFace>
              ))}
            </HandStrip>
            {playedChip && (
              <PlayedCard
                key={playedChip.card}
                chip={playedChip}
                rules={rules}
                art={art}
                folds={waiting !== null && ASKS_COUNTRIES.has(waiting.kind)}
              >
                {(intervene) => (
                  <CardChoices card={playedChip.card} onAnswer={onAnswer} intervene={intervene} {...data} />
                )}
              </PlayedCard>
            )}
          </div>
          {endPanels && (
            <>
              <OpeningPanel
                frame={frame}
                label={label}
                affiliation={affiliation}
                points={points}
                rules={rules}
                art={art}
              />
              <GameOverPanel frame={frame} {...endPanels} />
            </>
          )}
        </PlayedCardState>
      </GamePanels>
    </div>
  );
}
