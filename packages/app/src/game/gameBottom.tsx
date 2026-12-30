// The game screen's bottom edge, the whole width of the screen (GameScreen.tsx): the page's own controls, then the hand
// strip, with the Discard and Removed buttons after the cards and the Log and Mute buttons at its right end, then the
// card in play. It renders from its props alone.
import type { ReactNode } from "react";
import type { Frame } from "@terminal-dusk/host";
import { MuteButton } from "../audio/soundControls.tsx";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import type { CardPoints, CardRules } from "../displayText.ts";
import { actionPlaces } from "./actionPlaces.ts";
import { ASKS_COUNTRIES, asksForHandCards } from "./choicePlaces.ts";
import { CardFace, CloseCard } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { ContingencyStacks } from "./contingencyStacks.tsx";
import { EraEventOr } from "./eraEventFace.tsx";
import type { Pile, StripChip } from "./handCards.tsx";
import { StripCounts, chipsOf, handsPileOf, pilesOf } from "./handCards.tsx";
import { HandStrip } from "./handStrip.tsx";
import { LogButton } from "./logButton.tsx";
import { PlayedCard } from "./playedCard.tsx";
import type { Label } from "./regions.tsx";
import { CardChoices } from "./screenPrompts.tsx";
import type { PromptData } from "./screenPrompts.tsx";
import { SeenEye } from "./seenHandsSheet.tsx";
import type { GameScreenProps } from "./gameScreenProps.ts";

export function GameBottom({
  frame,
  label,
  affiliation,
  points,
  rules,
  art,
  hands,
  seen,
  foot,
  onAnswer,
  chips,
  playedChip,
  data,
}: Readonly<{
  frame: Frame;
  label: Label;
  affiliation: CardAffiliation;
  points: CardPoints | undefined;
  rules: CardRules | undefined;
  art: CardArt;
  hands: GameScreenProps["hands"];
  /** The rival's seen-hands sheet, or null when none was shown. */
  seen: Pile | null;
  foot: ReactNode;
  onAnswer: GameScreenProps["onAnswer"];
  chips: readonly StripChip[];
  /** The card in play, as a chip, or undefined. */
  playedChip: StripChip | undefined;
  data: PromptData;
}>) {
  const pub = frame.view.public;
  const waiting = onAnswer === undefined ? null : frame.decision;
  const handChoices = asksForHandCards(waiting);
  return (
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
          <EraEventOr card={chip.card}>
            <CardFace chip={chip} rules={rules} art={art}>
              <CloseCard />
            </CardFace>
          </EraEventOr>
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
          places={actionPlaces(waiting)}
        >
          {(intervene) => <CardChoices card={playedChip.card} onAnswer={onAnswer} intervene={intervene} {...data} />}
        </PlayedCard>
      )}
    </div>
  );
}
