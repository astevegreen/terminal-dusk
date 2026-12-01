// Puts the coach panel and its ring on the page (#781; Decision (architect) on #781): reads the boxes of the game
// screen's bars and of the piece the step explains, asks coachPlace.ts where the panel goes, and writes the answer
// straight onto the two elements, with no React render. useCoachLayout runs it every animation frame, so both follow a
// map that is dragged or zoomed (docs/architecture.md, Decision 6), answers that appear and a screen that turns.
import type { TutorialPiece } from "@terminal-dusk/host";
import { useLayoutEffect } from "react";
import type { RefObject } from "react";
import { GAP, overlaps, placeCoach } from "./coachPlace.ts";
import type { Box } from "./coachPlace.ts";
import { findPiece } from "./coachTarget.ts";

/** The panel's width (docs/design/screen-layout.md), for a page that has not laid it out yet. */
const WIDTH = 300;
/** How far the ring stands out round its piece. */
const RING = 3;
const TOP_BARS = ".game-top, .game-prompt";
const BOTTOM_BARS = ".game-bottom, .game-banner";
/** What lies between the bars and stays uncovered: the map's tools, its region header, the log pinned at the side. */
const KEEP_OUT = '.dm-tools, .dm-header, .game-drawer[data-pinned="true"]';
/** What opens over the screen: the ring is not drawn across it. */
const OVERLAYS = '[role="dialog"], .game-menu-body, .game-lifted';

/** The box `element` takes on screen, or null when it takes none or cannot be seen. */
function shown(element: Element): Box | null {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  if (right <= left || bottom <= top || getComputedStyle(element).visibility === "hidden") return null;
  return { left, top, right, bottom };
}

const boxes = (page: ParentNode, selector: string): Box[] =>
  [...page.querySelectorAll(selector)].map(shown).filter((box) => box !== null);

const centreIn = (box: Box, room: Box): boolean => {
  const x = (box.left + box.right) / 2;
  const y = (box.top + box.bottom) / 2;
  return x > room.left && x < room.right && y > room.top && y < room.bottom;
};

/** The screen. Not window.innerWidth: a phone browser widens that to hold whatever sticks out, the panel included. */
const screenBox = (): Box => {
  const { clientWidth, clientHeight } = document.documentElement;
  return { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
};

/** The box of the piece, or null when it is not on screen: for a place on the map, also when a bar or tool hides it. */
function targetBox(page: ParentNode, piece: TutorialPiece, area: Box, keepOut: readonly Box[]): Box | null {
  const element = findPiece(page, piece);
  const box = element && shown(element);
  if (!box) return null;
  if (typeof piece === "string") {
    return centreIn(box, screenBox()) ? box : null;
  }
  return centreIn(box, area) && !keepOut.some((other) => centreIn(box, other)) ? box : null;
}

function drawRing(ring: HTMLElement, target: Box | null): void {
  ring.hidden = target === null;
  if (target === null) return;
  const left = Math.max(0, target.left - RING);
  const top = Math.max(0, target.top - RING);
  ring.style.left = `${left}px`;
  ring.style.top = `${top}px`;
  ring.style.width = `${Math.min(screenBox().right, target.right + RING) - left}px`;
  ring.style.height = `${Math.min(screenBox().bottom, target.bottom + RING) - top}px`;
}

/** Places `panel` for `piece` on the page around it, and draws `ring` when the panel sits beside the piece. */
export function layoutCoach(panel: HTMLElement, ring: HTMLElement, piece: TutorialPiece | null): void {
  const page = panel.closest("main") ?? document.body;
  const area: Box = {
    left: GAP,
    top: Math.max(0, ...boxes(page, TOP_BARS).map((box) => box.bottom)) + GAP,
    right: screenBox().right - GAP,
    bottom: Math.min(screenBox().bottom, ...boxes(page, BOTTOM_BARS).map((box) => box.top)) - GAP,
  };
  const keepOut = boxes(page, KEEP_OUT);
  const target = piece === null ? null : targetBox(page, piece, area, keepOut);
  // The height the panel would take uncapped, which the cap already on it does not change.
  const body = panel.firstElementChild!;
  const height = panel.offsetHeight - body.clientHeight + body.scrollHeight;
  const place = placeCoach({ area, keepOut, width: panel.offsetWidth || WIDTH, height, target });
  panel.style.left = `${place.left}px`;
  panel.style.top = `${place.top}px`;
  // A capped panel scrolls; one at its own height gets a pixel to spare, as the browser's heights are rounded.
  panel.style.maxHeight = `${place.height < height ? place.height : place.height + 1}px`;
  const covered = target !== null && boxes(page, OVERLAYS).some((overlay) => overlaps(overlay, target));
  drawRing(ring, place.beside && !covered ? target : null);
}

/** Keeps the panel and its ring in place, every animation frame, for as long as they are on screen. */
export function useCoachLayout(
  panel: RefObject<HTMLElement | null>,
  ring: RefObject<HTMLElement | null>,
  piece: TutorialPiece | null,
): void {
  useLayoutEffect(() => {
    let frame = 0;
    const follow = (): void => {
      if (!panel.current || !ring.current) return;
      layoutCoach(panel.current, ring.current, piece);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  });
}
