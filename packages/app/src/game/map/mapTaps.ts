// What a tap on a country does (#772), as pure steps ZoomableMap follows, so every rule is unit-tested.
// Outside a decision, a badge on the whole map zooms into its region, and any other plaque or badge opens the
// country's details. While a decision asks for a country, a glowing plaque picks it; a glowing badge on the whole
// map first zooms into its region (docs/design/screen-layout.md, A turn, step 5), where a tap picks it; a dimmed
// country opens its details and picks nothing. A click from the keyboard or a screen reader picks a glowing country
// at once and opens any other's details, and so does a mouse's (it zooms with its wheel, #877): zooming helps only a finger.
import type { CountryId } from "@terminal-dusk/engine";
import type { View } from "./fitTransform.ts";
import type { Point, Size } from "./layout.ts";
import type { MarkerForm } from "./markerForm.ts";
import { BADGE, TAP, nearestTarget, onScreen } from "./markerForm.ts";
import type { PickState } from "./Marker.tsx";

export type TapAction = "pick" | "zoom" | "details";

export type TapContext = {
  /** The country's state in the waiting decision: null when none asks for a country. */
  pick: PickState;
  /** The form the countries have since the view last settled. */
  form: MarkerForm;
  /** Whether the map shows the whole map. */
  whole: boolean;
  /** A click from the keyboard or a screen reader. */
  keyboard: boolean;
  /** A click from a mouse, which zooms with its wheel instead (#877). */
  mouse?: boolean;
};

/** Whether a click came from a mouse, by the pointer event's own type, never by the platform. A touch laptop's finger says "touch". */
export const byMouse = (event?: { nativeEvent?: object }): boolean =>
  (event?.nativeEvent as { pointerType?: string } | undefined)?.pointerType === "mouse";

/** Whether a click landed on a region label's word "closed", which says why instead of zooming (RegionLabel.tsx). */
export const onClosed = (event?: { target?: unknown }): boolean =>
  ((event?.target as Partial<Element> | undefined)?.closest?.(".dm-label-closed") ?? null) !== null;

/** What a tap on a country does. */
export function tapAction({ pick, form, whole, keyboard, mouse = false }: TapContext): TapAction {
  const zooms = !keyboard && !mouse && form === "badge" && whole;
  if (pick === "glow") return zooms ? "zoom" : "pick";
  if (pick === "dim") return "details";
  return zooms ? "zoom" : "details";
}

/**
 * What a tap on a country does, zooming when it should: `zoom` tries to zoom into the country's region and says
 * whether it could. Where it could not (the region's countries frame no closer than the whole map), the tap acts as
 * it does zoomed in, so every country can be picked by a finger (#772).
 */
export function resolveTap(context: TapContext, zoom: () => boolean): TapAction {
  const action = tapAction(context);
  return action === "zoom" && !zoom() ? tapAction({ ...context, whole: false }) : action;
}

/** The country the player picked last, and when they last tapped it (ms). */
export type LastPick = { country: CountryId; at: number };

/** A tap on the country just picked repeats that pick when it comes within this time of the last tap there. */
export const REPEAT_TAP_MS = 1500;

/**
 * Whether a pointer's tap only repeats the pick just made: the same country, tapped again quickly, while the game shows
 * that pick and asks for nothing yet, or no longer offers the country. Such a tap does nothing. It opens no details
 * box, which would cover the map in the middle of a placing, and it is not kept for the next decision, which would
 * spend a point the player may not mean to. A country that glows again is picked again.
 */
export function repeatsPick(
  last: LastPick | null,
  tap: { country: CountryId; pick: PickState; keyboard: boolean; now: number },
): boolean {
  if (last === null || tap.keyboard || tap.pick === "glow") return false;
  return tap.country === last.country && tap.now - last.at < REPEAT_TAP_MS;
}

/**
 * A marker's tap target on screen: its drawn plaque or badge, at least 44 px each way (a badge's is a 44 px square
 * until a big screen draws the badge larger, #879), as markers.css sizes the marker.
 */
export const targetOf = (form: MarkerForm, plaque: Size, badge: Size = BADGE): Size => {
  const drawn = form === "badge" ? badge : plaque;
  return { w: Math.max(TAP, drawn.w), h: Math.max(TAP, drawn.h) };
};

/**
 * The country a pointer's tap at `at` (screen px in the map area) goes to: where two targets overlap, the one whose
 * centre is nearer. `tapped` (the button the browser chose) when the tap is in no target, as at an edge's rounding.
 */
export function tappedCountry(
  tapped: CountryId,
  at: Point,
  view: View,
  countries: Readonly<Record<CountryId, Point>>,
  target: Size,
): CountryId {
  const centres = new Map(Object.entries(countries).map(([id, p]) => [id, onScreen(view, p)]));
  return nearestTarget(centres, at, target) ?? tapped;
}

/**
 * Whether a finger that taps `country` was aimed at something else: at `at`, on the map as it stood before it changed
 * height a moment ago (`from`, mapControl's `before`), another country or none had its target there.
 */
export function aimedElsewhere(
  country: CountryId,
  at: Point,
  from: View,
  countries: Readonly<Record<CountryId, Point>>,
  target: Size,
): boolean {
  const centres = new Map(Object.entries(countries).map(([id, p]) => [id, onScreen(from, p)]));
  return nearestTarget(centres, at, target) !== country;
}
