// The card in play (#775; docs/design/screen-layout.md, "Card buttons say what they do"). Once played, a card leaves
// the hand, but the decisions that follow its play stay on it: "Event first" or "Points first" for a rival's card,
// then the action its points go to. So while such a decision waits for this screen the card stays open above the hand
// strip, whole (cardFace.tsx), with that decision's buttons. A tap elsewhere leaves it open; Escape, or something
// else opening (a hand card, a panel), folds it to a slim tab above the strip with its name, and a tap on the tab
// opens it again. When the decision asks for countries (a placing, a realignment), it folds by itself so the map is
// clear. "Intervene" folds it too and lights the countries; its tab then carries "Cancel", which goes back to the
// actions, and a tap on a country sends the one answer. Every answer once sent is final, so there is no Back.
// The fold and the intervention are local UI state, kept here so GameScreen stays hook-free: one memo-wrapped
// provider, reset by each new decision, and two memo-wrapped parts that read it, the card and the map's choices.
// Decision (architect) on #775.
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import type { CardRules } from "../displayText.ts";
import type { StripChip } from "./handCards.tsx";
import { cssLength } from "./map/uiScale.ts";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import { CardInPlayFolded } from "../promptChoices.tsx";
import { useScreenFlags } from "../screenFlags.tsx";
import "./playedCard.css";

/** The card in play's "Intervene" step, as the action menu's prompt takes it (decisionPrompts.tsx). */
export type Intervene = { on: boolean; set: (on: boolean) => void };

type Played = {
  /** Folded by the player (true), opened by the player (false), or neither since the decision came (null). */
  folded: boolean | null;
  setFolded: (folded: boolean | null) => void;
  intervene: Intervene;
};

const PlayedContext = createContext<Played | null>(null);

function usePlayed(): Played {
  const played = useContext(PlayedContext);
  if (played === null) throw new Error("no PlayedCardState around the card in play");
  return played;
}

/** Holds whether the card in play is folded and whether "Intervene" was tapped; both start again with each decision. */
function PlayedCardStateInner({ waitingId, children }: Readonly<{ waitingId: string | null; children: ReactNode }>) {
  const [folded, setFolded] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [seen, setSeen] = useState(waitingId);
  if (seen !== waitingId) {
    setSeen(waitingId);
    setFolded(null);
    setOn(false);
  }
  const value = useMemo<Played>(() => ({ folded, setFolded, intervene: { on, set: setOn } }), [folded, on]);
  return <PlayedContext.Provider value={value}>{children}</PlayedContext.Provider>;
}

/** Memo-wrapped, like GamePanels, so the hook-free test walkers step over it into its children. */
export const PlayedCardState = memo(PlayedCardStateInner);

/**
 * Gives `children` the card in play's "Intervene" step, so the thin banner can show the countries' hint once it is
 * tapped (#1156, B65). Memo-wrapped like the other readers of the provider.
 */
function WithInterveneInner({ children }: Readonly<{ children: (intervene: Intervene) => ReactNode }>) {
  const { intervene, folded } = usePlayed();
  // And whether the player folded the card, so the banner says where its choices went (playtest round 1).
  return <CardInPlayFolded.Provider value={folded === true}>{children(intervene)}</CardInPlayFolded.Provider>;
}
export const WithIntervene = memo(WithInterveneInner);

/**
 * The map's choices while the card in play is shown (`hideUntilIntervene` for the action menu): the menu's countries
 * glow only after "Intervene". `render` draws the map with the choices to show.
 */
function MapChoicesInner<T>({
  choices,
  none,
  hideUntilIntervene,
  render,
}: Readonly<{ choices: T; none: T; hideUntilIntervene: boolean; render: (choices: T) => ReactNode }>) {
  const { intervene } = usePlayed();
  return render(hideUntilIntervene && !intervene.on ? none : choices);
}
export const MapChoices = memo(MapChoicesInner) as typeof MapChoicesInner;

type PlayedCardProps = Readonly<{
  chip: StripChip;
  rules: CardRules | undefined;
  art: CardArt | undefined;
  /** The waiting decision asks for countries: the card starts folded, so the map is clear. */
  folds: boolean;
  /** The action menu's buttons' places (actionPlaces.ts); undefined for any other decision. */
  places: CSSProperties | undefined;
  /** The waiting decision's buttons for this card, given the "Intervene" step. */
  children: (intervene: Intervene) => ReactNode;
}>;

function PlayedCardInner({ chip, rules, art, folds, places, children }: PlayedCardProps) {
  const { folded, setFolded, intervene } = usePlayed();
  const shut = intervene.on || (folded ?? folds);
  // The lead cards panel shows over it: never both at once (#1091); after Continue the card shows as it was.
  const covered = useScreenFlags().opening;
  const card = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  // Where the keyboard goes after the card opens or folds: onto its first button, onto the tab, or onto Cancel.
  const focusNext = useRef<"card" | "tab" | "cancel" | null>(null);

  useEffect(() => {
    const next = focusNext.current;
    focusNext.current = null;
    if (next === "card") (card.current?.querySelector<HTMLElement>("button") ?? card.current)?.focus();
    if (next === "tab") tab.current?.focus();
    if (next === "cancel") cancel.current?.focus();
  }, [shut, intervene.on]);

  // When the picks panel closes and the card shows again, the keyboard goes onto its first button (the panel's
  // Continue, which had it, is gone).
  const wasCovered = useRef(false);
  useEffect(() => {
    if (wasCovered.current && !covered && !shut) card.current?.querySelector<HTMLElement>("button")?.focus();
    wasCovered.current = covered;
  }, [covered, shut]);

  // Open: Escape folds it to its tab, as does anything else opening; a tap elsewhere leaves it open, unless the
  // decision asks for countries, when a tap on the map folds it again.
  useEffect(() => {
    if (shut) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      focusNext.current = "tab";
      setFolded(true);
    };
    const onPointer = (event: PointerEvent): void => {
      const target = event.target as Node | null;
      if (folds && target && !card.current?.contains(target)) setFolded(true);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    const stopHearing = onOtherOpen(document, "played", () => setFolded(true));
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      stopHearing();
    };
  }, [shut, folds, setFolded]);

  // "Intervene" folds the card and puts the keyboard on the tab's Cancel; Cancel brings the card back.
  const step = useMemo<Intervene>(
    () => ({
      on: intervene.on,
      set: (on) => {
        focusNext.current = on ? "cancel" : "card";
        intervene.set(on);
      },
    }),
    [intervene],
  );

  const open = (): void => {
    announceOpen(document, "played");
    intervene.set(false);
    focusNext.current = "card";
    setFolded(false);
  };

  // A dialog that is not modal: named by the card, the keyboard goes onto its first button when it opens, Escape folds it
  // and puts the keyboard on its tab; the rest of the screen stays reachable (a tap or Tab elsewhere leaves it open).
  return (
    <>
      <div
        ref={card}
        role="dialog" // NOSONAR: a non-modal dialog kept open beside the page; a <dialog> element would need its own top layer
        aria-modal="false"
        aria-label={chip.name}
        className="game-lifted game-played"
        data-side={chip.side}
        data-testid="played-card"
        data-actions={places === undefined ? undefined : "true"}
        style={places}
        tabIndex={-1}
        hidden={shut || covered}
      >
        <CardFace chip={chip} rules={rules} art={art}>
          {children(step)}
        </CardFace>
      </div>
      {shut && !covered && (
        <div className="game-played-tab" data-side={chip.side} data-testid="played-tab">
          <button
            ref={tab}
            type="button"
            className="played-tab-name"
            aria-label={`${chip.name}, the card in play: open it`}
            aria-expanded={false}
            onClick={open}
          >
            {chip.name}
          </button>
          {intervene.on && (
            <button
              ref={cancel}
              type="button"
              className="played-tab-cancel"
              onClick={() => {
                focusNext.current = "card";
                intervene.set(false);
                setFolded(false);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Memo-wrapped: the test walkers step over it, and its function child is not walked. */
export const PlayedCard = memo(PlayedCardInner);

/** The space zoomed views keep above the folded tab, in CSS px at 1280x800; it grows with the furniture (--ui-px). */
const ABOVE_TAB = 8;

/**
 * How much of the bottom of the map area `area` the card in play's folded tab covers, with a little space, in CSS px;
 * 0 while the card is open or there is none. Zoomed views keep clear of it (Decision (architect) on #775).
 */
export function playedTabRoom(area: HTMLElement): number {
  const tab = area.closest(".game")?.querySelector(".game-played-tab");
  if (!tab) return 0;
  const cover = area.getBoundingClientRect().bottom - tab.getBoundingClientRect().top;
  return cover > 0 ? cover + ABOVE_TAB * (cssLength(area, "--ui-px") ?? 1) : 0;
}
