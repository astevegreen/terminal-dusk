// Puts the coach panel and its ring on the page (#781; Decision (architect) on #781): reads the boxes of the game
// screen's bars and of the piece the step explains, asks coachPlace.ts where the panel goes, and writes the answer
// straight onto the two elements, with no React render. useCoachLayout runs it every animation frame, so both follow a
// map that is dragged or zoomed (docs/architecture.md, Decision 6), answers that appear and a screen that turns.
import type { TutorialPiece } from "@terminal-dusk/host";
import { useLayoutEffect } from "react";
import type { RefObject } from "react";
import { placeClear } from "./coachAvoid.ts";
import { GAP, overlaps } from "./coachPlace.ts";
import type { Box, Place, Placing } from "./coachPlace.ts";
import { settle, type Settling } from "./coachSettle.ts";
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

/** The countries glowing for the player to tap, in any view of the map (#1081). */
const GLOWING = '.dm-marker[data-pick="glow"], .map-badge[data-pick="glow"], .map-box[data-pick="glow"]';
/** The countries the latest move acted in, which the player looks at next (playtest round 3). */
const TOUCHED = '.dm-marker[data-touched="true"]';
/** Every country on the drawn map: the coach covers as few as it can. */
const COUNTRIES = ".dm-marker";
/** What must not lie over the coach's words, or under them: the lasting chips, the "SAE played ..." banner and the
 *  buttons of the panels in the middle of the screen. */
const NOTES = ".lasting-chip, .lasting-more, .move-summary, .end-panel :is(button, summary, input)";
/** The cards and panels (such as Game over) open over the screen, and the folded card's tab, which the coach also keeps
 *  off; on a phone the card leaves the coach a column of its own (tutorial.css, #1106). Hidden ones are not counted, so
 *  that opening one is a new screen, placed at once. */
const CARDS = ".game-lifted:not([hidden]), .game-played-tab, .game-card-shown, .end-panel";
/** Half the side of the box kept clear round a glowing country's middle, in px. */
const MIDDLE = 6;

/** Each map drawing's last settled view. */
const settledViews = new WeakMap<HTMLElement, string>();

/**
 * The view the map last came to rest at. mapControl.ts sets `will-change` while a view is being moved by hand and takes
 * it off once it settles, which a view the app sets itself (a region, a reveal, the whole map) does at once.
 */
function viewOf(page: ParentNode): string {
  const world = page.querySelector<HTMLElement>(".dm-world");
  if (world === null) return "";
  if (!world.style.willChange) settledViews.set(world, world.style.transform);
  return settledViews.get(world) ?? "";
}

/**
 * What the screen is, as far as a drag cannot change it: the piece the step explains, the map's settled view and how
 * many glowing countries, chips and cards are in the page, whether or not they are in view. A new step, a card opening
 * or a jump of the map changes it (placed at once); a drag does not, however the countries move in and out of the area.
 */
const screenOf = (page: ParentNode, piece: TutorialPiece | null): string =>
  JSON.stringify([
    piece,
    viewOf(page),
    // Each kind of card on its own: the card in play giving way to its tab is a new screen too.
    [GLOWING, NOTES, ...CARDS.split(", ")].map((selector) => page.querySelectorAll(selector).length),
  ]);

const middleOf = (box: Box): Box => {
  const x = (box.left + box.right) / 2;
  const y = (box.top + box.bottom) / 2;
  return { left: x - MIDDLE, top: y - MIDDLE, right: x + MIDDLE, bottom: y + MIDDLE };
};

type Avoidance = {
  /** The lists of boxes the panel keeps off (coachAvoid.ts, Avoid). */
  spare: Box[][];
  otherwise: Box[][];
  withoutPiece: Box[][];
  /** What a spot kept through a drag must not lie on: the chips, the open cards, the middles of glowing countries. */
  kept: Box[];
};

function avoidance(page: ParentNode, area: Box): Avoidance {
  const notes = boxes(page, NOTES);
  const cards = boxes(page, CARDS);
  const inArea = (selector: string): Box[] => boxes(page, selector).filter((box) => overlaps(box, area));
  const glowing = inArea(GLOWING);
  const touched = inArea(TOUCHED);
  const middles = glowing.map(middleOf);
  const kept = [...middles, ...notes, ...cards];
  return {
    // Whole countries, then their middles (all a tap needs), then without the ones just acted in, only to be looked at.
    spare: [
      [...glowing, ...touched, ...notes, ...cards],
      [...kept, ...touched.map(middleOf)],
      ...(touched.length > 0 ? [kept] : []),
    ],
    otherwise: [[...notes, ...cards], [...middles, ...notes], notes, middles],
    // An open card outranks the piece the step is about (#1106).
    withoutPiece: cards.length > 0 ? [kept, [...notes, ...cards], cards] : [],
    kept,
  };
}

/** The columns and rows of spots a panel may move to, with no search, while the map moves. */
const GRID_COLS = 6;
const GRID_ROWS = 4;

/** What each panel was last placed for, so a still screen is not searched again every frame, nor a moving one (F5). */
const placed = new WeakMap<HTMLElement, Settling>();

/** Where the map's drawing is: two of its countries' boxes, which every pan and zoom moves. Not all 42, every frame. */
function mapAt(panel: HTMLElement): (Box | null)[] {
  const countries = (panel.closest("main") ?? document.body).querySelectorAll(COUNTRIES);
  return [...countries].filter((_, i) => i === 0 || i === countries.length - 1).map(shown);
}

function placeKept(
  panel: HTMLElement,
  input: Placing,
  avoid: Avoidance,
  countries: () => Box[],
  screen: string,
  now: number,
): Place {
  // A drag moves the piece, the glowing countries and the boxes drawn over the map; the rest (the panel's size, the bars, the screen) decides a new place at once.
  const { target, ...rest } = input;
  const { area, width } = input;
  const covered = [...input.keepOut, ...(target ? [target] : []), ...avoid.kept];
  const fits = (place: Place): boolean => {
    const spot: Box = { left: place.left, top: place.top, right: place.left + width, bottom: place.top + place.height };
    return !covered.some((box) => overlaps(spot, box));
  };
  // A coarse grid of spots over the clear area (24 box tests, not the 8 px scan of placeClear), nearest the kept spot first.
  const fallbacks = (): Place[] => {
    const kept = placed.get(panel)?.place ?? { left: area.left, top: area.top, height: 0, beside: false };
    const { height } = kept;
    const spots: Place[] = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const left = area.left + ((area.right - area.left - width) * col) / (GRID_COLS - 1);
        const top = area.top + ((area.bottom - area.top - height) * row) / (GRID_ROWS - 1);
        spots.push({ left, top, height, beside: target !== null });
      }
    }
    const far = (spot: Place): number => Math.hypot(spot.left - kept.left, spot.top - kept.top);
    return spots.sort((one, two) => far(one) - far(two));
  };
  const state = settle(
    placed.get(panel),
    // What the step is, never what is visible now (a pan takes a country or the piece out of the area): see `screen`.
    JSON.stringify([rest, screen]),
    JSON.stringify([target, avoid.spare, avoid.otherwise, mapAt(panel)]),
    now,
    () => placeClear(input, { ...avoid, countries: countries() }),
    { fits, fallbacks },
  );
  placed.set(panel, state);
  return state.place;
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
export function layoutCoach(
  panel: HTMLElement,
  ring: HTMLElement,
  piece: TutorialPiece | null,
  now: number = performance.now(),
): void {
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
  // Unfolding, that cap is the tab's, lower than the buttons, which then stick out of the panel by `out`.
  const out = Math.max(0, panel.scrollHeight - panel.clientHeight);
  const height = panel.offsetHeight + out - body.clientHeight + body.scrollHeight;
  const input = { area, keepOut, width: panel.offsetWidth || WIDTH, height, target };
  const countries = (): Box[] => boxes(page, COUNTRIES);
  const place = placeKept(panel, input, avoidance(page, area), countries, screenOf(page, piece), now);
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
