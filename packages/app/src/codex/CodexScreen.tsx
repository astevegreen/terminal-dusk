// The home menu's Codex (#1106; docs/design/screen-layout.md, "Home menu screens"): every card, by era and side, to
// read only. The list is on the left and the card's face, the same one the game shows (game/cardFace.tsx) with no
// buttons under it, on the right; the screen wears the chosen era's theme. A free player reads the Full Game's cards
// too (owner, 24 Dec 2026), each under a short note; nothing here plays a card or starts a game. An event that happens
// by itself when an era starts is listed first under that era, marked with when it happens (#1106). The list is one stop
// for Tab: the arrow keys (and Home and End) move along it, and the face follows.
import type { CardId, EraId } from "@terminal-dusk/engine";
import {
  firstDeckCardName,
  firstDeckCardRules,
  firstDeckEraName,
  firstDeckEraTitle,
  firstDeckRuleset,
  firstDeckShownEra,
} from "@terminal-dusk/host/first-deck";
import { useContext, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { SIDE_NAME } from "../displayText.ts";
import { EraEventsContext, happensText } from "../eraEvents.ts";
import { firstDeckArt } from "../game/cardArt.ts";
import { CardFace } from "../game/cardFace.tsx";
import { EraEventFace } from "../game/eraEventFace.tsx";
import { ChipFace, chipName, chipsOf } from "../game/handCards.tsx";
import type { StripChip } from "../game/handCards.tsx";
import { stripMove } from "../game/handStrip.tsx";
import { themeFor } from "../game/themes/eraTheme.ts";
import { pointsOf } from "../pointsOf.ts";
import "../game/typeScale.css";
import "./codex.css";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The first deck's eras, in the order their cards come; the older future cards are among the future cards (#1106). */
const ERAS: readonly EraId[] = [...new Set(firstDeckRuleset.cards.map((card) => firstDeckShownEra(card.era)))];
/** The free game's era: every other era's cards belong to the Full Game. */
const FREE_ERA: EraId = "era-1";
const SIDES_LISTED = ["lio", "sae", "neutral"] as const;

const points = pointsOf(firstDeckRuleset);
const affiliation = (id: CardId) => firstDeckRuleset.cards.find((card) => card.id === id)?.affiliation;

/** An era's cards: LIO's, then SAE's, then the neutral ones, each side's by name. */
function groupsOf(era: EraId): { side: StripChip["side"]; chips: StripChip[] }[] {
  const ids = firstDeckRuleset.cards.filter((card) => firstDeckShownEra(card.era) === era).map((card) => card.id);
  const chips = chipsOf(ids, firstDeckCardName, points, affiliation).sort((a, b) => a.name.localeCompare(b.name));
  return SIDES_LISTED.map((side) => ({ side, chips: chips.filter((chip) => chip.side === side) }));
}

export type CodexScreenProps = {
  /** Whether the player owns the Full Game; an owner sees no note. */
  owns: boolean;
  /** True until the check of what the player owns has answered: no note yet, so an owner is not shown one. */
  checking: boolean;
  onBack: () => void;
};

export function CodexScreen({ owns, checking, onBack }: Readonly<CodexScreenProps>) {
  const [era, setEra] = useState<EraId>(FREE_ERA);
  const [picked, setPicked] = useState<CardId | null>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const radios = useId();
  // The era's own event is listed first, as the thing its era opens with (#1106). It is no side's and has no points.
  const events = useContext(EraEventsContext).filter((event) => event.era === era);
  const eventChips = events.map((event): StripChip => ({
    card: event.id,
    name: event.name,
    points: undefined,
    side: "neutral",
  }));
  const groups = [
    ...(events.length === 0 ? [] : [{ heading: "When the era starts", chips: eventChips }]),
    ...groupsOf(era).map(({ side, chips: cards }) => ({
      heading: side === "neutral" ? "Neutral" : SIDE_NAME[side],
      chips: cards,
    })),
  ];
  const chips = groups.flatMap((group) => group.chips);
  const at = Math.max(
    chips.findIndex((chip) => chip.card === picked),
    0,
  );
  const shown = chips[at];
  const shownEvent = events.find((event) => event.id === shown?.card);

  const onKeyDown = (event: KeyboardEvent): void => {
    const next = stripMove(event.key, at, chips.length);
    if (next === null) return;
    event.preventDefault();
    setPicked(chips[next]!.card);
    items.current[next]?.focus();
  };

  return (
    <main className="screen codex" data-theme={themeFor(era)}>
      <header className="codex-top">
        <button type="button" style={TAP} onClick={onBack}>
          Back
        </button>
        <h1>Codex</h1>
        <fieldset className="codex-eras">
          <legend>Era</legend>
          {ERAS.map((id) => (
            <label key={id} style={TAP}>
              <input
                type="radio"
                name={radios}
                value={id}
                checked={id === era}
                onChange={() => {
                  setEra(id);
                  setPicked(null);
                }}
              />
              {firstDeckEraTitle(id)}
            </label>
          ))}
        </fieldset>
      </header>
      <div className="codex-body">
        <div key={era} role="toolbar" aria-orientation="vertical" aria-label="Cards" className="codex-list">
          {groups.map(({ heading, chips: cards }) => (
            <section key={heading}>
              <h2>{heading}</h2>
              {cards.map((chip) => {
                const i = chips.indexOf(chip);
                return (
                  <button
                    key={chip.card}
                    ref={(el) => {
                      items.current[i] = el;
                    }}
                    type="button"
                    className="codex-card"
                    data-side={chip.side}
                    aria-label={
                      events.some((event) => event.id === chip.card)
                        ? `${chip.name}, ${happensText(era).replace("Happens", "happens")}`
                        : chipName(chip)
                    }
                    aria-current={i === at ? "true" : undefined}
                    tabIndex={i === at ? 0 : -1}
                    onClick={() => setPicked(chip.card)}
                    onKeyDown={onKeyDown}
                  >
                    <ChipFace chip={chip} />
                  </button>
                );
              })}
            </section>
          ))}
        </div>
        {/* Keyed by the card, so each one opens at its top. */}
        <div key={shown?.card} className="codex-detail">
          <p className="codex-era">{firstDeckEraName(era)}</p>
          {!owns && !checking && era !== FREE_ERA && (
            <p className="codex-note">Full Game {shownEvent === undefined ? "card" : "event"}. You can read it here.</p>
          )}
          {shown && (
            <section className="codex-face" data-side={shown.side} aria-label={shown.name}>
              {shownEvent === undefined ? (
                <CardFace chip={shown} rules={firstDeckCardRules} art={firstDeckArt} />
              ) : (
                <EraEventFace event={shownEvent} when={happensText(shownEvent.era)} />
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
