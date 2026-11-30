// The drawn map's wiring to the browser (L2, #465; docs/architecture.md, Decision 6): wheel, pointer and resize
// events on the map area move one wrapper by a CSS transform written straight to its style, never through a
// React render. The maths is in fitTransform.ts and gestures.ts; this file only listens and writes.
// Plaques or badges (#772): every move also writes the zoom as `--dm-scale`, which keeps the markers at their screen
// size, and once the view settles (start, Whole map, a region, a focus, a reveal, a resize, the end of a drag or
// pinch, or a pause after the wheel) it asks markerForm.ts and writes the answer as the wrapper's `data-form`, and
// whether the region names are large enough to tap as `data-regions`. During a pan or zoom both stay as they were,
// and React never renders. Decisions (architect) on #772.
import {
  MAX_ZOOM,
  clampView,
  fitTransform,
  focusTransform,
  frameExtent,
  minScale,
  revealView,
  transformCss,
  zoomAt,
} from "./fitTransform.ts";
import type { Bounds, View } from "./fitTransform.ts";
import { NO_GESTURE, pointerDown, pointerMove, pointerUp, wheelFactor } from "./gestures.ts";
import type { Point, Rect, Size } from "./layout.ts";
import { PLAQUE, framePad, markerForm, onScreen, regionsTappable } from "./markerForm.ts";
import type { MarkerForm } from "./markerForm.ts";

/** The view, kept by ZoomableMap in a ref, so it lasts while the map is redrawn or the List is shown. */
export type SavedView = { current: View | null };

/**
 * What the map frames and checks (#772): the countries' and home boxes' extent, every country's centre, and the
 * regions' rectangles, whose name buttons hide when the smallest is drawn under 44 px.
 */
export type MapFrame = { extent: Rect; countries: readonly Point[]; regions?: readonly Rect[] };

/** How long after the last wheel event the view counts as settled, in ms. */
export const WHEEL_SETTLE_MS = 150;
/** A hair over the Whole map's zoom still counts as the whole map, after rounding. */
const WHOLE_SLACK = 1e-6;

export type MapControl = {
  /** Shows `rect` (a region) as large as fits, centred. */
  fit: (rect: Rect) => void;
  /** Shows the whole map: every country and home box as large as fits, with room for its plaque (#772). */
  whole: () => void;
  /**
   * Shows `extent` (a region's countries, layout.ts regionExtent) as large as fits with room for its plaques, as
   * Whole map frames them all (#772). False, moving nothing, when that view would still be the whole map, or the map
   * area has no size: there is nothing closer to zoom to.
   */
  frame: (extent: Rect) => boolean;
  /**
   * Zooms in on `country` in `region` until a marker is drawn at least `pickScale` times its size (L7, #487): the
   * region fitted, or larger and centred on the country, within the clamps. False when that is the view already
   * (or the map area has no size), so there is nothing to zoom to.
   */
  focus: (region: Rect, country: Point, pickScale: number) => boolean;
  /** Moves the map, without zooming, just enough to show `rect` (a marker the keyboard's focus is on). */
  reveal: (rect: Rect) => void;
  /** How large the map is drawn now: 1 is the layout's own size; 0 before the map area has a size. */
  scale: () => number;
  /** The view now, or null before the map area has a size. */
  view: () => View | null;
  /** How the countries are drawn since the view last settled (#772). */
  form: () => MarkerForm;
  /** Whether the map shows the whole map, or less zoomed in than it (a pinch out past it). */
  isWhole: () => boolean;
  /** A plaque's size on screen now, in CSS px, from the stylesheet (it is larger on a large screen). */
  plaque: () => Size;
  /** Fits the view to the map area's new size: still the whole map if it was, otherwise within the clamps. */
  resize: () => void;
  dispose: () => void;
};

const sameView = (a: View, b: View): boolean => a.scale === b.scale && a.x === b.x && a.y === b.y;
const NOT_PASSIVE: AddEventListenerOptions = { passive: false };
const CAPTURE: AddEventListenerOptions = { capture: true };

/** A CSS length variable of `element` in px, or undefined where there is no stylesheet (a test). */
function cssPx(element: HTMLElement, name: string): number | undefined {
  try {
    const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Starts listening on `viewport` (the map area) and moving `wrapper` (the drawing of size `content`) inside it.
 * `frame` is what "Whole map" shows and whose countries decide plaques or badges; left out, the whole drawing and no
 * countries (always plaques).
 */
export function controlMap(
  viewport: HTMLElement,
  wrapper: HTMLElement,
  content: Size,
  saved: SavedView,
  frame?: MapFrame,
): MapControl {
  let gesture = NO_GESTURE;
  let shownOn: Size = { w: 0, h: 0 };
  let form: MarkerForm = "plaque";
  /** The view when it last settled, and whether it showed the whole map then. */
  let settledView: View | null = null;
  let settledWhole = false;
  let wheelTimer: ReturnType<typeof setTimeout> | undefined;

  const screen = (): Size => ({ w: viewport.clientWidth, h: viewport.clientHeight });
  const bounds = (): Bounds => ({ content, viewport: screen() });
  const plaque = (): Size => ({
    w: cssPx(wrapper, "--map-plaque-w") ?? PLAQUE.w,
    h: cssPx(wrapper, "--map-plaque-h") ?? PLAQUE.h,
  });
  const wholeOn = (size: Size): View =>
    frame === undefined
      ? fitTransform({ x: 0, y: 0, ...content }, size)
      : clampView(frameExtent(frame.extent, size, framePad(plaque())), { content, viewport: size });
  const hasSize = (size: Size): boolean => size.w > 0 && size.h > 0;
  const show = (view: View): void => {
    saved.current = view;
    shownOn = screen();
    wrapper.style.transform = transformCss(view);
    wrapper.style.setProperty("--dm-scale", String(view.scale));
  };
  const isWhole = (): boolean => {
    const now = screen();
    return saved.current === null || !hasSize(now) || saved.current.scale <= wholeOn(now).scale + WHOLE_SLACK;
  };
  /** The view has settled: plaques where they fit, badges otherwise; and whether it shows the whole map. */
  const settle = (): void => {
    const view = saved.current;
    if (view === null) return;
    form = markerForm(
      (frame?.countries ?? []).map((p) => onScreen(view, p)),
      plaque(),
      screen(),
    );
    settledView = view;
    settledWhole = isWhole();
    wrapper.dataset["form"] = form;
    wrapper.dataset["whole"] = String(settledWhole);
    wrapper.dataset["regions"] = regionsTappable(frame?.regions ?? [], view.scale) ? "shown" : "hidden";
  };
  const showSettled = (view: View): void => {
    show(view);
    settle();
  };
  const at = (event: { clientX: number; clientY: number }): Point => {
    const box = viewport.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  /** Keeps a drag's moves coming here even off the map; a pointer already gone (or a made-up one) is let be. */
  const capture = (id: number): void => {
    try {
      viewport.setPointerCapture(id);
    } catch {
      // Nothing to capture: the drag still moves the map while the pointer stays over it.
    }
  };

  const resize = (): void => {
    const now = screen();
    if (!hasSize(now)) return;
    const was = saved.current;
    // Whether it showed the whole map as it last settled, and has not moved since (a wheel run or a pinch still going
    // keeps its zoom): worked out again now, the old screen's whole map would use the new screen's plaque size from the
    // stylesheet, which a resize across a breakpoint changes (#772).
    const wasWhole =
      was === null || !hasSize(shownOn) || (settledWhole && settledView !== null && sameView(was, settledView));
    showSettled(wasWhole ? wholeOn(now) : clampView(was, bounds()));
  };

  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (saved.current === null) return;
    show(zoomAt(saved.current, wheelFactor(event.deltaY, event.deltaMode, event.ctrlKey), at(event), bounds()));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(settleWheel, WHEEL_SETTLE_MS);
  };
  /** A wheel run has ended: its pause, or a finger or button down before the pause, which settles it there. */
  const settleWheel = (): void => {
    clearTimeout(wheelTimer);
    wheelTimer = undefined;
    settle();
  };
  const onDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // So the wheel's pause never settles the view in the middle of the drag or pinch this may start.
    if (wheelTimer !== undefined) settleWheel();
    gesture = pointerDown(gesture, event.pointerId, at(event));
  };
  const onMove = (event: PointerEvent): void => {
    if (saved.current === null) return;
    const next = pointerMove(gesture, event.pointerId, at(event), saved.current, bounds());
    gesture = next.gesture;
    if (!gesture.dragging) return;
    // Taken only once it is a drag, so a tap's click still reaches the region button under it.
    if (!viewport.hasPointerCapture(event.pointerId)) capture(event.pointerId);
    if (!sameView(next.view, saved.current)) show(next.view);
  };
  const onUp = (event: PointerEvent): void => {
    const was = gesture;
    gesture = pointerUp(gesture, event.pointerId);
    // The last finger of a drag or pinch came up: the view has settled.
    if (gesture.dragging && was.pointers.length > 0 && gesture.pointers.length === 0) settle();
  };
  /** The click that ends a drag or pinch is not a tap. A keyboard's click (detail 0) always goes through. */
  const onClick = (event: MouseEvent): void => {
    if (gesture.dragging && gesture.pointers.length === 0 && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (gesture.pointers.length === 0) gesture = NO_GESTURE;
  };

  const listeners: [string, (event: never) => void, AddEventListenerOptions | undefined][] = [
    ["wheel", onWheel, NOT_PASSIVE],
    ["pointerdown", onDown, undefined],
    ["pointermove", onMove, undefined],
    ["pointerup", onUp, undefined],
    ["pointercancel", onUp, undefined],
    ["click", onClick, CAPTURE],
  ];
  for (const [type, fn, options] of listeners) viewport.addEventListener(type, fn as EventListener, options);
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  observer?.observe(viewport);

  const start = screen();
  if (hasSize(start)) showSettled(saved.current === null ? wholeOn(start) : clampView(saved.current, bounds()));

  return {
    fit: (rect) => {
      if (hasSize(screen())) showSettled(clampView(fitTransform(rect, screen()), bounds()));
    },
    whole: () => {
      if (hasSize(screen())) showSettled(wholeOn(screen()));
    },
    frame: (extent) => {
      const now = screen();
      if (!hasSize(now)) return false;
      const largest = minScale(bounds()) * MAX_ZOOM;
      const next = clampView(frameExtent(extent, now, framePad(plaque()), largest), bounds());
      if (next.scale <= wholeOn(now).scale + WHOLE_SLACK) return false;
      showSettled(next);
      return true;
    },
    focus: (region, country, pickScale) => {
      if (!hasSize(screen())) return false;
      const largest = minScale(bounds()) * MAX_ZOOM;
      const next = clampView(focusTransform(region, country, screen(), pickScale, largest), bounds());
      if (saved.current !== null && sameView(next, saved.current)) return false;
      showSettled(next);
      return true;
    },
    reveal: (rect) => {
      if (saved.current !== null && hasSize(screen())) showSettled(revealView(saved.current, rect, bounds()));
    },
    scale: () => saved.current?.scale ?? 0,
    view: () => saved.current,
    form: () => form,
    isWhole,
    plaque,
    resize,
    dispose: () => {
      clearTimeout(wheelTimer);
      for (const [type, fn, options] of listeners) viewport.removeEventListener(type, fn as EventListener, options);
      observer?.disconnect();
    },
  };
}
