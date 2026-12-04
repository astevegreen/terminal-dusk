// The rules of what the game screen opens (L9, #489; L10, #490; #770; #774; docs/design/screen-layout.md), kept apart
// from React so they are tested without a browser: the menu, the log drawer, the Details panel and the Discard and
// Removed sheets (panels.tsx). One shows at a time (principle 5: one thing open at a time). None stays over the map:
// Escape closes the open one and puts the keyboard back on its opener, a tap anywhere outside it and its opener
// closes it, and a new decision for the player closes it, so the decision is never under it. The one exception is the
// log pinned open at the side of a large screen (L10), which stays until the player unpins or closes it.
import type { Decision } from "@terminal-dusk/engine";

type DecisionId = Decision["id"];

/** The piles whose cards a sheet lists (#774), both hands in a replay (#780), and the cards seen in the rival's hand
 *  (#886: its eye is in the counts, not a button of the strip). */
export type PileId = "discard" | "removed" | "hands" | "rivalHand";

/** What the game screen opens. */
export type PanelId = "menu" | "log" | "details" | PileId;

/** Whether `panel` is a pile's sheet, which gives the keyboard back to its button however it closes. */
export const isPile = (panel: PanelId): panel is PileId =>
  panel === "discard" || panel === "removed" || panel === "hands" || panel === "rivalHand";

/** The player opened `panel` while `forId` waited (null: no decision waited), or null: none is open. */
export type Opened = { panel: PanelId; forId: DecisionId | null } | null;

/** The panel that shows, with `waitingId` the decision waiting now (null: none), or null for none. */
export function shownPanel(opened: Opened, waitingId: DecisionId | null): PanelId | null {
  return opened !== null && opened.forId === waitingId ? opened.panel : null;
}

/**
 * Whether the log shows: opened and still showing, or pinned. A pinned log shows only on a large screen
 * (`large`), so a window made narrow again gets back the map it covered.
 */
export function logShown(shown: PanelId | null, pinned: boolean, large: boolean): boolean {
  return shown === "log" || (pinned && large);
}

/**
 * The panel that closes on Escape or on a tap outside it, or null: the one shown, unless that is the log and the
 * log is pinned, which stays.
 */
export function dismissable(shown: PanelId | null, pinnedLog: boolean): PanelId | null {
  return shown === "log" && pinnedLog ? null : shown;
}

/** What the wiring needs of a part of the page: whether a tapped thing is inside it. */
export type PanelPart = { contains: (node: Node | null) => boolean };
export type PanelParts = {
  panel: PanelPart;
  opener: PanelPart & { focus: () => void };
  /** Parts a tap on which leaves the panel open, for them to act on: the log's openers, over Details (#503). */
  keep?: readonly PanelPart[];
  /** Given: a tap outside that lands on no control also puts the keyboard back on the opener (#774). */
  giveBack?: boolean;
};

/** What takes the keyboard when it is tapped: after such a tap it stays where the tap put it. */
const CONTROLS = "button, a[href], input, select, textarea, summary";

/** Whether the tapped thing is, or is inside, a control. */
const onControl = (node: Node | null): boolean => ((node as Element | null)?.closest?.(CONTROLS) ?? null) !== null;

/** What shows that a press will end in no click of its own: a later press, a cancelled pointer or a key. */
const NO_CLICK = ["pointerdown", "pointercancel", "keydown"] as const;

/**
 * Calls `focus` once the tap now going on has ended in its click: the browser moves the focus to what was pressed
 * only after the pointer went down. A press that never becomes a click, such as a drag of the map, is dropped at the
 * first of `NO_CLICK`, so a later click from the keyboard leaves the focus alone.
 */
function focusAfterTap(doc: EventTarget, focus: () => void): void {
  const drop = (): void => {
    doc.removeEventListener("click", back, true);
    for (const type of NO_CLICK) doc.removeEventListener(type, drop, true);
  };
  const back = (): void => {
    drop();
    focus();
  };
  doc.addEventListener("click", back, true);
  // Added while the first press is still being handled, below this listener's phase, so they hear only later events.
  for (const type of NO_CLICK) doc.addEventListener(type, drop, true);
}

/**
 * While a panel is open: listens on `doc` for Escape and for a tap outside both the panel and its opener, and calls
 * `close`. Escape puts the keyboard back on the opener, and so does such a tap with `giveBack`. A tap on the opener
 * is left to the opener, which closes the panel itself. Returns the function that stops it.
 */
export function dismissPanel(doc: EventTarget, parts: PanelParts, close: () => void): () => void {
  const onKey = (event: Event): void => {
    if ((event as KeyboardEvent).key !== "Escape") return;
    close();
    parts.opener.focus();
  };
  const onPointer = (event: Event): void => {
    const target = event.target as Node | null;
    if (parts.panel.contains(target) || parts.opener.contains(target)) return;
    if (parts.keep?.some((kept) => kept.contains(target))) return;
    close();
    if (parts.giveBack === true && !onControl(target)) focusAfterTap(doc, () => parts.opener.focus());
  };
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("pointerdown", onPointer);
  return () => {
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("pointerdown", onPointer);
  };
}
