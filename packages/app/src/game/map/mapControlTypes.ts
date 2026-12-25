// The types of the drawn map's controller (mapControl.ts): the view it keeps, what it is told of the map, and what
// it offers ZoomableMap.
import type { View } from "./fitTransform.ts";
import type { Point, Rect, Size } from "./layout.ts";
import type { MarkerForm } from "./markerForm.ts";

/** The view, kept by ZoomableMap in a ref, so it lasts while the map is redrawn or the List is shown. */
export type SavedView = { current: View | null };

/**
 * What the map frames and checks (#772): the countries' and home boxes' extent, every country's centre, and the
 * regions' rectangles, whose buttons hide when the smallest is drawn under 44 px. For the region header (#773): how
 * much of the map area's top it covers when zoomed in, and who hears which region the view settled on. For the card
 * in play's folded tab (#775): how much of its bottom the tab covers, which zoomed views keep clear of. For the move's
 * notes (#972): `headerRoom(true)` reaches their bottom, `notesWidth` is their width, `notesBelow` hears where they stand.
 */
export type MapFrame = {
  extent: Rect;
  countries: readonly Point[];
  regions?: readonly (Rect & { id?: string })[];
  headerRoom?: (withNotes?: boolean) => number;
  notesWidth?: () => number;
  notesBelow?: (below: boolean) => void;
  footRoom?: () => number;
  /** What the folded tab and the chips cover of the map area, in its px: a region zoom leaves no country there. */
  footCovers?: () => readonly Rect[];
  onRegion?: (region: string) => void;
};

/** The view before the map area's height changed, and where the area's corner stood on the page. */
export type Before = { view: View; left: number; top: number };

export type MapControl = {
  /** Zooms to `region`, whose countries `extent` holds, below the header, always past the whole map (#773). */
  show: (extent: Rect, region: string) => void;
  /** Shows the whole map: every country and home box as large as fits (#772). */
  whole: () => void;
  /**
   * Shows `extent` (a region's countries, layout.ts regionExtent) as large as fits with room for its plaques, as
   * Whole map frames them all (#772), below the header; `region` names it (#773). False, moving nothing, when that
   * view would still be the whole map, or the map area has no size: there is nothing closer to zoom to.
   */
  frame: (extent: Rect, region?: string) => boolean;
  /** Moves the map, without zooming, just enough to show `rect` (a marker the keyboard's focus is on) uncovered. */
  reveal: (rect: Rect) => void;
  /** How large the map is drawn now: 1 is the layout's own size; 0 before the map area has a size. */
  scale: () => number;
  /** The view now, or null before the map area has a size. */
  view: () => View | null;
  /** How the countries are drawn since the view last settled (#772). */
  form: () => MarkerForm;
  /** Whether the map shows the whole map, or less zoomed in than it (a pinch out past it). */
  isWhole: () => boolean;
  /** The region the view last settled on (#773), or undefined before that or on a map with no named regions. */
  region: () => string | undefined;
  /** The region last zoomed to, until the player moves the map. */
  aimed: () => string | undefined;
  /** How much of the map area's top the header covers now, in CSS px: 0 on the whole map. */
  top: () => number;
  /** A plaque's size on screen now, in CSS px, from the stylesheet (it is larger on a large screen) and the room there is. */
  plaque: () => Size;
  /** A badge's size on screen now, in CSS px, from the stylesheet (it grows on a big screen, #879) and the room there is. */
  badge: () => Size;
  /** Where the map stood until its height changed less than RESIZE_TAP_GUARD_MS ago, or null, also once the player
   *  has moved the map since: what a finger already on its way was aimed at. */
  before: () => Before | null;
  /** The player asked for the move that comes next, with a button: `before` is forgotten, as a drag, the wheel and a
   *  tap that zooms (`frame`) forget it by themselves. */
  playerMoved: () => void;
  /** Fits the view to the map area's new size: still the whole map if it was, otherwise within the clamps. */
  resize: () => void;
  dispose: () => void;
};
