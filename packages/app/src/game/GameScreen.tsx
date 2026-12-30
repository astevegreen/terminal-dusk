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
import { EventSounds } from "../audio/useEventSounds.tsx";
import { countryNames } from "../countryChoices.ts";
import { gameOverText } from "../displayText.ts";
import "./typeScale.css";
import "./map/mapTheme.css";
import "./gameScreen.css";
import "./map/mapList.css";
import "./handStrip.css";
import "./decisionBanner.css";
import { firstDeckArt } from "./cardArt.ts";
import { mapChoices, reasonsFor } from "./choiceReasons.ts";
import { credibilityWarning } from "./credibilityWarning.ts";
import { chipsOf } from "./handCards.tsx";
import { handPointsOf, playedChipOf } from "./handPoints.ts";
import { Abilities } from "./abilities.tsx";
import { TechRaceDetails } from "./techSteps.tsx";
import { playedCardOf } from "./choicePlaces.ts";
import { Drawers } from "./drawers.tsx";
import { GameOverPanel, OpeningPanel } from "./endPanels.tsx";
import { ContingencyDraw } from "./contingencyDraw.tsx";
import { GameBottom } from "./gameBottom.tsx";
import type { GameScreenProps } from "./gameScreenProps.ts";
import { GameMenu } from "./menu.tsx";
import { CrisisBanner } from "./movePlayer/crisisBanner.tsx";
import { MovePlayer } from "./movePlayer/MovePlayer.tsx";
import { GamePanels } from "./panels.tsx";
import { MapChoices, PlayedCardState } from "./playedCard.tsx";
import { ScoringNow } from "./ScoringNow.tsx";
import { Contingency, MapArea, MapKey, Records, Region, ThisGame } from "./regions.tsx";
import type { Walking } from "./regions.tsx";
import { EraEventPanel } from "./eraEventPanel.tsx";
import { ScoringHold, ScoringPanels } from "./ScoringWalk.tsx";
import { waitingPrompt } from "./screenPrompts.tsx";
import { PlayedCardLarge } from "./playedCardLarge.tsx";
import { RevealPanel } from "./revealPanel.tsx";
import { seenPile } from "./seenHandsSheet.tsx";
import { StatusStrip } from "./statusStrip.tsx";
import { ScreenFlags } from "../screenFlags.tsx";
import { themeFor } from "./themes/eraTheme.ts";
import { ThinBanner } from "./thinBanner.tsx";
import { MoveNotes } from "./lastingChips.tsx";
import { SENDING_TEXT, waitingText } from "./turnCues.ts";
import type { Choice } from "../promptChoices.tsx";

export type { GameScreenProps } from "./gameScreenProps.ts";

/** No country to pick: one shared empty list, so the map's `memo` sees the same value from frame to frame. */
const NO_CHOICES: readonly Choice[] = [];

/** The game screen, with each newer frame's events played one at a time first (MovePlayer, #885) and an era's scoring
 *  walked before a newer frame shows (ScoringHold, #777). */
export function GameScreen(props: Readonly<GameScreenProps>) {
  const { frame, log, era, label, soundPace = "live" } = props;
  const view = <GameScreenView {...props} />;
  return (
    <MovePlayer
      frame={frame}
      recent={props.recent}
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
  noIntervention,
  everyChoice = false,
  refusal,
  menu,
  pageHasTitle = false,
  alert,
  foot,
  detailsNote,
  extraDetails,
  hands,
  soundPace,
  deadlines,
  turnCues = true,
  sending = false,
  endPanels,
  seenHands,
  walking = false,
  panelsFor = null,
}: Readonly<GameScreenProps & { walking?: Walking; panelsFor?: string | null }>) {
  const pub = frame.view.public;
  // The viewer's own cards show the points they give now, and why when not printed (#914); every other card, printed.
  const own = handPointsOf(frame, points, label);
  const chips = chipsOf(frame.view.mine?.hand ?? [], label, own.points, affiliation, own.why);
  // The countries the waiting decision lets this screen pick, which glow on the map (L7, #487).
  const waiting = onAnswer === undefined ? null : frame.decision;
  const played = playedCardOf(frame, waiting);
  const playedNow = played === undefined ? [] : chipsOf([played], label, own.points, affiliation, own.why);
  const playedChip = playedChipOf(waiting, playedNow[0], points);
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
  const seen = seenPile(seenHands ?? [], frame.viewer, frame.seq, label, points, affiliation);
  return (
    // A game with no map gives its map box only its one line (gameScreen.css).
    <div className={pub.map === undefined ? "game game-no-map" : "game"} data-theme={themeFor(pub.era ?? era)}>
      {/* Shown only on a screen taller than it is wide (gameScreen.css): the same layout, held the wrong way. */}
      {/* The screen's one top heading, for a screen reader's heading list; the status strip is the sighted title. */}
      {!pageHasTitle && <h1 className="sr-only">Terminal Dusk, the game</h1>}
      <p className="game-rotate-hint">Turn your phone sideways to play.</p>
      <EventSounds frame={frame} pace={soundPace} />
      <GamePanels waitingId={frame.decision?.id ?? panelsFor}>
        <ScreenFlags>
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
              question={
                sending ? <p className="game-waiting">{SENDING_TEXT}</p> : waitingPrompt(data, onAnswer, "thin")
              }
              owed={waiting === null || sending ? null : credibilityWarning(frame, noIntervention)}
              refusal={refusal}
              alert={alert}
              result={pub.status.kind === "over" ? gameOverText(pub.status, frame.viewer) : null}
              waiting={turnCues ? waitingText(frame.viewer, pub) : null}
              walking={walking}
            />
            <MoveNotes frame={frame} label={label} panelsFor={panelsFor} />
            {/* The Details panel (#780): This game, the scoring now (#1101), the records, the Contingency decks, the
            abilities and the map's key. */}
            <Drawers
              log={log}
              details={
                <>
                  <ThisGame frame={frame} era={era} label={label} note={detailsNote} walking={walking}>
                    {extraDetails}
                  </ThisGame>
                  <Records pub={pub} />
                  <ScoringNow pub={pub} />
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
              render={(shown) => (
                <MapArea frame={frame} choices={shown} onAnswer={onAnswer} sending={sending} homePulse={turnCues} />
              )}
            />
            {/* An era's scoring walks region by region over the map (#777; ScoringHold holds the frame). */}
            <ScoringPanels />
            {/* The event that starts the next era shows large after it (#1106). */}
            <EraEventPanel />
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
            <GameBottom
              frame={frame}
              label={label}
              affiliation={affiliation}
              points={points}
              rules={rules}
              art={art}
              hands={hands}
              seen={seen}
              foot={foot}
              onAnswer={onAnswer}
              chips={chips}
              playedChip={playedChip}
              data={data}
            />
            {endPanels && (
              <>
                {!endPanels.withoutOpeningPanel && (
                  <OpeningPanel
                    frame={frame}
                    label={label}
                    affiliation={affiliation}
                    points={points}
                    rules={rules}
                    art={art}
                  />
                )}
                <GameOverPanel frame={frame} {...endPanels} />
              </>
            )}
          </PlayedCardState>
        </ScreenFlags>
      </GamePanels>
    </div>
  );
}
