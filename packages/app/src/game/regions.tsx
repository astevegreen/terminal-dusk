// The small regions of the game screen. Each one only shows fields of the frame it is given; none works
// anything out from the cards (.claude/rules/app.md).
import { DECKS, SIDES } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, DeckId, EraId, PublicState, Side } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import {
  ESCALATION_NAME,
  credibilityClock,
  eraClock,
  eraText,
  gameOverText,
  playsText,
  sideFullName,
} from "../displayText.ts";
import type { Choice } from "../promptChoices.tsx";
import type { CardRules, Label } from "../displayText.ts";
import { Explain } from "./explain.tsx";
import { explainCredibility } from "./explainText.ts";
import { closedText } from "./tracks.tsx";
import { ZoomableMap } from "./ZoomableMap.tsx";

export type { Label } from "../displayText.ts";

/**
 * A named region: an accessible name and a test id. `role` overrides the section's region role (the log);
 * `scrolls` makes it reachable by keyboard, for a region that is itself the scrolling element; `headed` also shows the
 * title as a heading, for a box of the Details panel.
 */
export function Region({
  id,
  title,
  className,
  role,
  scrolls,
  headed,
  children,
}: Readonly<{
  id: string;
  title: string;
  className?: string;
  role?: "log";
  scrolls?: boolean;
  headed?: boolean;
  children: ReactNode;
}>) {
  return (
    <section aria-label={title} data-testid={id} className={className} role={role} tabIndex={scrolls ? 0 : undefined}>
      {headed && <h2 className="game-details-heading">{title}</h2>}
      {children}
    </section>
  );
}

const upper = (side: Side): string => side.toUpperCase();
const names = (cards: CardId[], label: Label): string => (cards.length === 0 ? "none" : cards.map(label).join(", "));
const holds = (frame: Frame, side: Side): string => `${upper(side)} holds ${frame.view.counts.hands[side]} cards`;

function viewerText(frame: Frame): string {
  return frame.viewer === "spectator" ? "Spectating" : `You play ${sideFullName(frame.viewer)}`;
}

/** True while an era's scoring walks, "event" while its next era's event shows (#1106; ScoringWalk.tsx). */
export type Walking = boolean | "event";

/** `walking`: the decision or the result the screen holds back waits for Continue (#785). */
function statusText(frame: Frame, walking: Walking): string {
  const { status } = frame.view.public;
  if (walking === "event") return "A new era's event";
  if (walking) return "Scoring the era";
  if (status.kind === "over") return gameOverText(status, frame.viewer);
  if (frame.viewer === "spectator") return "Game active";
  return frame.decision ? "Your decision" : "Waiting for the other side";
}

/**
 * The era's words, in the status bar and in the Details panel: `era` is the latest `eraStarted` event's; before the
 * first one, the era the frame shows is named (#669). A game with no map has no era, and no line (the rules do not
 * change; the engine sets an era only with a map).
 */
const eraLine = (pub: PublicState, era: EraId | null): string | null => {
  const shown = era ?? pub.era;
  return shown === undefined ? null : eraText(shown);
};

/**
 * The status strip's turn over its era (#770). The strip shows short words on a phone and long ones on a large
 * screen (statusStrip.css); what it does not show, and the whole sentences, are kept for a screen reader.
 */
export function StatusBar({
  frame,
  era,
  walking = false,
}: Readonly<{ frame: Frame; era: EraId | null; walking?: Walking }>) {
  const pub = frame.view.public;
  const shown = era ?? pub.era;
  const clock = shown === undefined ? null : eraClock(shown);
  const line = eraLine(pub, era);
  const opening = pub.opening !== undefined;
  const credibility = credibilityClock(pub, frame.viewer);
  return (
    <Region id="status-bar" title="Status" className="game-status">
      <span className="sr-only">{viewerText(frame)}</span>
      <span className="strip-turn">
        {/* The opening runs before turn 1 (core-loop.md), though the engine counts it as turn 1 (#1078). */}
        <span className="strip-turn-long">{opening ? "Opening" : `Turn ${pub.turn} of ${pub.turns}`}</span>
        <span className="strip-short" aria-hidden="true">
          {opening ? "Opening" : `Turn ${pub.turn}/${pub.turns}`}
        </span>
      </span>
      {!opening && <span className="sr-only">{playsText(pub)}</span>}
      {/* The era and this turn's Credibility share one row, so the strip stays two rows high (#1085). */}
      <span className="strip-sub">
        {clock !== null && (
          <span className="strip-era" aria-hidden="true">
            <span className="strip-long">{clock.long}</span>
            <span className="strip-short">{clock.short}</span>
          </span>
        )}
        {credibility !== null && (
          <span className="strip-credibility">
            <span className="strip-long">{credibility.long}</span>
            <span className="strip-short">{credibility.short}</span>
          </span>
        )}
      </span>
      {line !== null && <span className="sr-only">{line}</span>}
      {credibility !== null && <Explain what="credibility" lines={explainCredibility(pub)} />}
      {/* Only the state text is a polite live region, so its change is announced and the rest is not. */}
      <output className="sr-only">{statusText(frame, walking)}</output>
    </Region>
  );
}

/**
 * The Details panel's first section (#770, #780): what the strip has no room to show on one line, then the era in
 * full with its years (#674), the opponent, the AI's difficulty (`note`, a game against the AI), the deck, the cards
 * in play, and what the page adds after them (a replay's seed check, an online game's deadline).
 */
export function ThisGame({
  frame,
  era,
  label,
  note,
  walking = false,
  children,
}: Readonly<{
  frame: Frame;
  era: EraId | null;
  label: Label;
  note?: string | undefined;
  walking?: Walking;
  children?: ReactNode;
}>) {
  const pub = frame.view.public;
  const end = pub.map?.scoring?.track.end;
  const line = eraLine(pub, era);
  const parts = [viewerText(frame), statusText(frame, walking)];
  if (pub.opening === undefined) parts.push(playsText(pub));
  const credibility = credibilityClock(pub, frame.viewer);
  if (credibility !== null) parts.push(credibility.long);
  if (end !== undefined) parts.push(`${end} at either end wins`);
  if (end !== undefined && pub.escalation !== undefined)
    parts.push(`Escalation: ${ESCALATION_NAME[pub.escalation] ?? ""}`, closedText(pub));
  return (
    <Region id="this-game" title="This game" headed>
      <p className="game-this-game">{parts.join(" · ")}</p>
      {line !== null && (
        <Region id="era" title="Era">
          <p>{line}</p>
        </Region>
      )}
      <Opponent frame={frame} />
      {note !== undefined && <p data-testid="ai-difficulty">{note}</p>}
      <p>{`Deck: ${frame.view.counts.deck} cards`}</p>
      <p>{`In play: ${names(pub.inPlay, label)}`}</p>
      {children}
    </Region>
  );
}

/** The lasting markers' labels (`public.markers`), in the order they were set (#780). */
export function Records({ pub }: Readonly<{ pub: PublicState }>) {
  return (
    <Region id="records" title="Records" headed>
      <p>{pub.markers.length === 0 ? "None yet" : pub.markers.join(", ")}</p>
    </Region>
  );
}

/** A short key to what the map draws, for a player who has not met it (#780). Its words are placeholders. */
export function MapKey() {
  return (
    <Region id="map-key" title="How to read the map" headed>
      <ul>
        <li>
          Plaque: a country, with its name, stability, both sides&apos; influence and a mark if it is a battleground.
        </li>
        <li>Badge: a country where plaques would overlap, with its net influence; a ring marks a battleground.</li>
        <li>Pips: on a region&apos;s label, each side&apos;s level there, one to three.</li>
        <li>Glow: a country you may pick now. Tap one to answer.</li>
      </ul>
    </Region>
  );
}

/**
 * The map, zoomed out or into one region. It is itself the scrolling element, so the keyboard can reach it. The
 * waiting decision's country choices glow on it, and a tap on one sends its answer (L7, #487).
 */
export function MapArea({
  frame,
  choices,
  onAnswer,
  sending,
  homePulse,
}: Readonly<{
  frame: Frame;
  choices?: readonly Choice[];
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  /** The player's answer is on its way (ZoomableMap). */
  sending?: boolean;
  /** False: the side to move's home box does not pulse (a replay, #771). */
  homePulse?: boolean;
}>) {
  return (
    <Region id="map-area" title="Map" className="game-map" scrolls>
      <ZoomableMap
        pub={frame.view.public}
        events={frame.events}
        {...(choices === undefined ? {} : { choices })}
        onAnswer={onAnswer}
        sending={sending === true}
        {...(homePulse === undefined ? {} : { homePulse })}
      />
    </Region>
  );
}

/** One card in the hand: its name, with its rules text on its own line when the game has rules text for it. */
export function HandCard({
  card,
  label,
  rules,
}: Readonly<{ card: CardId; label: Label; rules: CardRules | undefined }>) {
  const text = rules?.(card);
  if (text === undefined) return <li>{label(card)}</li>;
  return (
    <li>
      <span className="hand-card-name">{label(card)}</span>
      <span className="hand-card-rules">{text}</span>
    </li>
  );
}

function Opponent({ frame }: Readonly<{ frame: Frame }>) {
  if (frame.viewer === "spectator") return null;
  return (
    <Region id="opponent" title="Opponent">
      {SIDES.filter((s) => s !== frame.viewer).map((s) => (
        <p key={s}>{holds(frame, s)}</p>
      ))}
    </Region>
  );
}

/** A Contingency deck's name on screen: "LIO", "SAE" or "World". */
const deckName = (id: DeckId): string => (id === "world" ? "World" : upper(id));

export function Contingency({ pub }: Readonly<{ pub: PublicState }>) {
  return (
    <Region id="contingency" title="Contingency decks" headed>
      {DECKS.map((id) => {
        const deck = pub.contingency[id];
        return (
          <p
            key={id}
          >{`${deckName(id)}: ${deck.left.length} left: ${deck.left.join(", ")}. Deck: ${deck.cards.join(", ")}`}</p>
        );
      })}
    </Region>
  );
}
