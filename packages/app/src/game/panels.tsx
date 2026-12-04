// What the game screen holds open (#770, principle 5 of docs/design/screen-layout.md: one thing at a time): the menu,
// the log drawer, the Details panel or a pile's sheet (#774), which control opened the log, and whether the log is
// pinned. The controls that open them sit far apart (the Menu button in the status strip, the newest line in the thin
// banner, the Discard, Removed and Log buttons on the hand strip), so they share this through a context. Each closes
// on Escape and on a tap outside it (drawerControl.ts), when a new decision waits for the player, and when a card is
// lifted (openOne.ts, #503); the log pinned at the side of a large screen stays. A pile's sheet gives the keyboard
// back to its button however it closes, unless what closed it takes the keyboard itself. This is local UI state, so
// GameScreen stays hook-free: the hooks live here. Decision (architect) on #770.
import type { Decision } from "@terminal-dusk/engine";
import { createContext, memo, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { dismissable, dismissPanel, isPile, logShown, shownPanel } from "./drawerControl.ts";
import type { Opened, PanelId, PileId } from "./drawerControl.ts";
import { useLargeScreen } from "./largeScreen.ts";
import { announceOpen, onOtherOpen } from "./openOne.ts";

/** The controls that open something: the Menu button (Details gives it the focus back), the log's two, and each pile's
 *  button. */
export type OpenerId = "menu" | "logButton" | "bannerLine" | PileId;
type LogOpener = "logButton" | "bannerLine";

export type Panels = {
  /** Each panel's element id, for the openers' aria-controls. */
  ids: Record<PanelId, string>;
  shown: PanelId | null;
  logOpen: boolean;
  /** Which control opened the log last. */
  logVia: LogOpener;
  large: boolean;
  pinnedLog: boolean;
  setOpener: (id: OpenerId, element: HTMLButtonElement | null) => void;
  setPanel: (panel: PanelId, element: HTMLElement | null) => void;
  /** Opens the menu, closing whatever else is open; closes it on a second tap. */
  toggleMenu: () => void;
  openDetails: () => void;
  /** Opens a pile's sheet, closing whatever else is open; closes it on a second tap. */
  togglePile: (pile: PileId) => void;
  /** Opens the log, or closes it. Over Details, it brings the log to the front instead (#503). */
  toggleLog: (via: LogOpener) => void;
  /** A drawer's own Close button: closes it and puts the keyboard back on what opened it. */
  closeBack: (panel: PanelId) => void;
  togglePin: () => void;
};

const PanelsContext = createContext<Panels | null>(null);

export function usePanels(): Panels {
  const panels = useContext(PanelsContext);
  if (panels === null) throw new Error("no GamePanels around this part of the game screen");
  return panels;
}

type Elements = {
  openers: Partial<Record<OpenerId, HTMLButtonElement | null>>;
  panels: Partial<Record<PanelId, HTMLElement | null>>;
};

/** What gets the keyboard back when `panel` closes: what opened it, or the Log button once the banner's line is gone. */
function openerOf({ openers }: Elements, panel: PanelId, logVia: LogOpener): HTMLButtonElement | null {
  if (isPile(panel)) return openers[panel] ?? null;
  if (panel !== "log") return openers.menu ?? null;
  return openers[logVia] ?? openers.logButton ?? null;
}

/** The controls a tap on which leaves `panel` open, for them to act on: the log's two, over the log or Details. */
function keptBy({ openers }: Elements, panel: PanelId): HTMLButtonElement[] {
  if (panel === "menu" || isPile(panel)) return [];
  return [openers.logButton, openers.bannerLine].filter((el) => el !== undefined && el !== null);
}

/**
 * While `active` shows: the keyboard's place moves into a drawer or a sheet (the menu leaves it on its button), and
 * Escape, a tap outside, or a card lifted by any means closes it.
 */
function useDismiss(active: PanelId | null, elements: Elements, logVia: LogOpener, close: () => void): void {
  useEffect(() => {
    if (active === null) return;
    const panel = elements.panels[active];
    if (!panel) return;
    // The focus does not scroll: a drawer starts its slide off to the right, and scrolling it into view would shift
    // the whole game.
    if (active !== "menu") panel.focus({ preventScroll: true });
    // Looked up when used: the banner's line may have gone since it opened the log.
    const opener = () => openerOf(elements, active, logVia);
    const sheet = isPile(active);
    const stopTaps = dismissPanel(
      document,
      {
        panel,
        opener: { contains: (node) => opener()?.contains(node) ?? false, focus: () => opener()?.focus() },
        keep: keptBy(elements, active),
        giveBack: sheet,
      },
      close,
    );
    // Something else has opened. A sheet hands the keyboard back first, so it is not lost with the sheet; what opened
    // moves it on if it takes it.
    const stopHearing = onOtherOpen(document, "panel", () => {
      if (sheet && panel.contains(document.activeElement)) opener()?.focus();
      close();
    });
    return () => {
      stopTaps();
      stopHearing();
    };
    // `elements` is one object for the screen's whole life and `close` always does the same; only a change of what
    // shows restarts the wiring.
  }, [active]);
}

function GamePanelsInner({ waitingId, children }: Readonly<{ waitingId: Decision["id"] | null; children: ReactNode }>) {
  const [opened, setOpened] = useState<Opened>(null);
  const [pinned, setPinned] = useState(false);
  const [logVia, setLogVia] = useState<LogOpener>("logButton");
  const large = useLargeScreen();
  const shown = shownPanel(opened, waitingId);
  // A panel a new decision has closed is forgotten, so it does not open again once that decision is answered.
  if (opened !== null && shown === null) setOpened(null);
  const pinnedLog = pinned && large;
  const logOpen = logShown(shown, pinned, large);
  const id = useId();
  const elements = useRef<Elements>({ openers: {}, panels: {} }).current;
  useDismiss(dismissable(shown, pinnedLog), elements, logVia, () => setOpened(null));

  // One object until something it reads changes, so the parts that use it are not redrawn for nothing.
  const panels = useMemo((): Panels => {
    const close = (): void => setOpened(null);
    const open = (panel: PanelId): void => {
      announceOpen(document, "panel");
      setOpened({ panel, forId: waitingId });
    };
    const closeLog = (): void => {
      setPinned(false);
      if (shown === "log") close();
    };
    return {
      ids: {
        menu: `${id}-menu`,
        log: `${id}-log`,
        details: `${id}-details`,
        discard: `${id}-discard`,
        removed: `${id}-removed`,
        hands: `${id}-hands`,
        rivalHand: `${id}-rival-hand`,
      },
      shown,
      logOpen,
      logVia,
      large,
      pinnedLog,
      setOpener: (opener, element) => {
        elements.openers[opener] = element;
      },
      setPanel: (panel, element) => {
        elements.panels[panel] = element;
      },
      toggleMenu: () => (shown === "menu" ? close() : open("menu")),
      openDetails: () => open("details"),
      togglePile: (pile) => (shown === pile ? close() : open(pile)),
      toggleLog: (via) => {
        if (logOpen && shown !== "details") {
          closeLog();
          return;
        }
        setLogVia(via);
        open("log");
      },
      closeBack: (panel) => {
        if (panel === "log") closeLog();
        else close();
        openerOf(elements, panel, logVia)?.focus();
      },
      togglePin: () => {
        if (pinnedLog) open("log");
        setPinned(!pinnedLog);
      },
    };
  }, [id, elements, waitingId, shown, logOpen, logVia, large, pinnedLog]);
  return <PanelsContext.Provider value={panels}>{children}</PanelsContext.Provider>;
}

/**
 * Wrapped in `memo`, like HandStrip: a memo element is not a plain function, so the test walkers that call function
 * components directly (testMode/promptTree.ts, online/test/screenTree.ts) step over its hooks and walk on into its
 * children.
 */
export const GamePanels = memo(GamePanelsInner);
