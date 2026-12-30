// The Map area's one hook holder (docs/architecture.md, Decision 6). It keeps the Map/List mode and the List's zoom
// as local UI state, and, on the drawn map (L2, #465), the view in a ref: mapControl.ts moves the wrapper by a CSS
// transform written straight to its style on wheel, drag, pinch, a region's tap and "Whole map", outside React's
// renders, and switches plaques and badges when the view settles (#772). Both zooms stay across frames, so the
// rival's moves keep the same place on screen with the new numbers; a List zoom the new frame's map lacks draws the
// whole list (shownZoom).
// A tap on a country (#772) follows mapTaps.ts: it picks a glowing country, zooms into the region of a badge on the
// whole map, or opens the country's details box, the one piece of state here that changes on a tap. Where two tap
// targets overlap, the nearer centre wins. A click from the keyboard or a screen reader picks at once. A quick tap
// again on the country just picked, before it can be picked again, does nothing.
import type { AnswerValue, CountryId, GameEvent, PublicState, RegionId } from "@terminal-dusk/engine";
import { memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { picksByCountry } from "../countryChoices.ts";
import { touchedCountries } from "../eventPresentation.ts";
import type { Choice } from "../promptChoices.tsx";
import type { Zoom } from "./MapView.tsx";
import { CountryDetails } from "./map/CountryDetails.tsx";
import { DETAILS_GAP, detailsPlace } from "./map/detailsPlace.ts";
import type { DetailsPlace } from "./map/detailsPlace.ts";
import { countryFacts } from "./map/countryFacts.ts";
import type { View } from "./map/fitTransform.ts";
import { markerExtent, regionExtent } from "./map/layout.ts";
import type { Point, Size } from "./map/layout.ts";
import { plaqueRect, regionOf } from "./map/mapRegions.ts";
import { watchChipWheel } from "./map/chipWheel.ts";
import { watchCovers } from "./map/coverPlaques.ts";
import { watchNotes } from "./map/notesWatch.ts";
import { layoutFor } from "./map/layoutFor.ts";
import { regionCycle, stepRegion } from "./map/regionCycle.ts";
import { footCovers, footRoom } from "./map/footRoom.ts";
import { headerRoom, notesWidth, showInHeader } from "./map/RegionHeader.tsx";
import { controlMap } from "./map/mapControl.ts";
import { playedTabRoom } from "./playedCard.tsx";
import { useReportFlag } from "../screenFlags.tsx";
import { CoachFocus } from "./coachFocus.ts";
import { ScoringFocus } from "./scoringFocus.ts";
import { NO_OVERLAY, withInfluence } from "./movePlayer/countryBeat.ts";
import { MoveBeat, MoveTrail, OutlinedCountries } from "./movePlayer/movePlaying.ts";
import type { MapControl } from "./map/mapControl.ts";
import { pickState, tappable, type MapPicks } from "./map/mapPicks.ts";
import { useListPicks } from "./map/pausedPicks.ts";
import { MapPanel } from "./map/MapPanel.tsx";
import type { MapMode } from "./map/MapPanel.tsx";
import { aimedElsewhere, repeatsPick, resolveTap, tappedCountry, targetOf } from "./map/mapTaps.ts";
import type { LastPick } from "./map/mapTaps.ts";
import type { MarkerHandlers, TapHow } from "./map/Marker.tsx";
import { nextPulse } from "./map/pulse.ts";
import { cssLength } from "./map/uiScale.ts";
import type { Pulse } from "./map/pulse.ts";
import "./map/mapTheme.css";
import "./map/drawnMap.css";
import "./map/markers.css";

const NO_EVENTS: readonly GameEvent[] = [];
const NO_CHOICES: readonly Choice[] = [];

type ZoomableMapProps = {
  pub: PublicState;
  /** The frame's events, whose countries the drawn map highlights. */
  events?: readonly GameEvent[];
  /** The view shown first: the drawn map unless a test asks for the List. */
  startMode?: MapMode;
  /** The waiting decision's country choices (countryChoices.ts), which glow on the map; none when not answerable. */
  choices?: readonly Choice[];
  /** Sends a picked country's answer; left out, nothing can be picked. */
  onAnswer?: ((value: AnswerValue) => void) | undefined;
  /** The player's answer is on its way: the List keeps its buttons, switched off. */
  sending?: boolean;
  /** False: the side to move's home box does not pulse (a replay, #771). Left out, it does. */
  homePulse?: boolean;
};

/** The open details box: which country, and which way it opens. */
type Open = { country: CountryId; place: (box: Size) => DetailsPlace };

function ZoomableMapInner({
  pub: held,
  events = NO_EVENTS,
  startMode = "map",
  choices = NO_CHOICES,
  onAnswer,
  sending = false,
  homePulse = true,
}: Readonly<ZoomableMapProps>) {
  const [mode, setMode] = useState<MapMode>(startMode);
  // The prompt's hint names the list's buttons while the List shows (#1093).
  useReportFlag("list", mode === "list");
  const [zoom, setZoom] = useState<Zoom>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const saved = useRef<View | null>(null);
  const control = useRef<MapControl | null>(null);
  // While a move plays (#885) the held frame's numbers take each influence event as its beat comes (#887).
  const move = useContext(MoveBeat);
  const pub = useMemo(() => withInfluence(held, move?.overlay ?? NO_OVERLAY), [held, move?.overlay]);
  const layout = useMemo(() => (pub.map === undefined ? undefined : layoutFor(pub.map)), [pub.map]);
  // The highlight: the countries this frame's events touched, until the next frame. Each new batch of events flips
  // the pulse's beat, so they pulse again even when the last batch touched them too (pulse.ts; L9, #489). While a move
  // plays (#885), the batch is the event playing now.
  const trail = useContext(MoveTrail);
  const lit = move?.events ?? trail ?? events;
  // A log line the player tapped (#892) outlines its own countries in their place, steadily, with no beat playing.
  const outlined = useContext(OutlinedCountries);
  const touched = useMemo(
    () => new Set<CountryId>(move === null && outlined !== null ? outlined : touchedCountries(lit)),
    [lit, move, outlined],
  );
  const [pulse, setPulse] = useState<Pulse>({ events: lit, beat: 0 });
  const next = nextPulse(pulse, lit);
  if (next !== pulse) setPulse(next);
  const byCountry = useMemo(() => picksByCountry(choices), [choices]);
  const picks = useMemo<MapPicks | undefined>(
    () =>
      onAnswer === undefined || byCountry.size === 0
        ? undefined
        : { choices: byCountry, answer: (choice) => onAnswer(choice.value) },
    [byCountry, onAnswer],
  );
  const listPicks = useListPicks(picks, sending || move?.own === true);
  // The latest of what the handlers read, so the handlers stay the same object and the markers' memo holds.
  const latest = useRef({ picks, onAnswer, layout, pub });
  latest.current = { picks, onAnswer, layout, pub };
  const lastPick = useRef<LastPick | null>(null);

  /** Opens the details box of `country`, on the side of it where it fits. */
  const openDetails = useCallback((country: CountryId) => {
    const ctl = control.current;
    const view = ctl?.view();
    const at = latest.current.layout?.countries[country];
    const map = viewport.current;
    if (ctl === null || !view || at === undefined || map === null) return;
    // What shows of the map: below the region header (#773) and the thin banner, above the card in play's tab (#775),
    // inside the left and right edges (#839). The hand strip is outside the map area.
    const top = ctl.top();
    const area = { x: 0, y: top, w: map.clientWidth, h: Math.max(0, map.clientHeight - top - playedTabRoom(map)) };
    const plaque = ctl.plaque();
    // Up or down is chosen from the map area without the tab, as it was before the tab was counted.
    const split = top + (map.clientHeight - top) / 2;
    const gap = DETAILS_GAP * (cssLength(map, "--ui-px") ?? 1);
    setOpen({ country, place: (box) => detailsPlace(at, view, plaque, area, box, split, gap) });
  }, []);

  const markers = useMemo<MarkerHandlers>(
    () => ({
      tap: (tapped, how: TapHow) => {
        const now = latest.current;
        const ctl = control.current;
        const view = ctl?.view();
        const area = viewport.current?.getBoundingClientRect();
        const pointed =
          how.keyboard || ctl === null || area === undefined || now.layout === undefined
            ? null
            : { ...how.at, countries: now.layout.countries, target: targetOf(ctl.form(), ctl.plaque(), ctl.badge()) };
        // The pointer's tap as a place on the map area, whose corner is at (`left`, `top`) on the page.
        const on = (at: Point, { left, top }: { left: number; top: number }): Point => ({
          x: at.x - left,
          y: at.y - top,
        });
        // A pointer's tap goes to the nearer centre where two targets overlap.
        const country =
          pointed === null || !view || area === undefined
            ? tapped
            : tappedCountry(tapped, on(pointed, area), view, pointed.countries, pointed.target);
        const context = {
          pick: pickState(now.picks, country),
          form: ctl?.form() ?? "plaque",
          whole: ctl?.isWhole() ?? true,
          keyboard: how.keyboard,
          mouse: !how.keyboard && how.mouse === true,
        };
        const at = performance.now();
        if (repeatsPick(lastPick.current, { country, pick: context.pick, keyboard: how.keyboard, now: at })) {
          lastPick.current = { country, at };
          return;
        }
        lastPick.current = null;
        const action = resolveTap(context, () => {
          const region = regionOf(now.layout, now.pub, country);
          return region !== undefined && ctl?.frame(region.rect, region.id) === true;
        });
        const choice = now.picks === undefined ? undefined : tappable(now.picks.choices, country);
        if (action === "pick" && choice !== undefined && now.onAnswer !== undefined) {
          // The map changed height a moment ago (the chips' row on a phone), and the finger was aimed at another country.
          const was = ctl?.before() ?? null;
          if (pointed !== null && was !== null) {
            const aimed = on(pointed, was);
            if (aimedElsewhere(country, aimed, was.view, pointed.countries, pointed.target)) return;
          }
          setOpen(null);
          lastPick.current = { country, at };
          now.onAnswer(choice.value);
        } else if (action !== "zoom") openDetails(country);
      },
      reveal: (country) => {
        const rect = plaqueRect(latest.current.layout, control.current, country);
        if (rect !== undefined) control.current?.reveal(rect);
      },
    }),
    [openDetails],
  );

  /**
   * Closes the details box and, when `refocus` asks, puts focus back on its country. A tap outside the box closes it on
   * its way down, and the browser then moves focus to whatever the tap landed on, or to the page when that takes no
   * focus: so once the tap is over, focus left on the page goes back to the country too. A panel or a card that opened
   * keeps the focus it took.
   */
  const shown = useRef<CountryId | null>(null);
  shown.current = open?.country ?? null;
  const closeDetails = useCallback(({ refocus }: { refocus: boolean }) => {
    const was = shown.current;
    setOpen(null);
    if (was === null || !refocus) return;
    const country = (): HTMLElement | null | undefined =>
      viewport.current?.querySelector<HTMLElement>(`.dm-marker[data-country="${was}"] button`);
    country()?.focus({ preventScroll: true });
    setTimeout(() => {
      if (document.activeElement === null || document.activeElement === document.body)
        country()?.focus({ preventScroll: true });
    }, 0);
  }, []);

  const w = layout?.size.w ?? 0;
  const h = layout?.size.h ?? 0;

  /** Zooms the drawn map to a region: its countries, or its rectangle when none of them is drawn. */
  const showRegion = (id: RegionId): void => {
    if (layout === undefined) return;
    const rect = regionExtent(layout, pub.map?.countries ?? [], id) ?? layout.regions[id];
    if (rect !== undefined) control.current?.show(rect, id);
  };
  // The notes' observer outlives the render its effect ran in: it reads the latest render's showRegion through this.
  const regionShower = useRef(showRegion);
  regionShower.current = showRegion;

  // Re-run only when the drawing's size changes or the drawn map is shown, so new frames keep the view.
  useLayoutEffect(() => {
    if (mode !== "map" || viewport.current === null || wrapper.current === null || layout === undefined) return;
    const area = viewport.current;
    const frame = {
      extent: markerExtent(layout),
      countries: Object.values(layout.countries),
      regions: Object.entries(layout.regions).map(([id, rect]) => ({ id, ...rect })),
      headerRoom: (withNotes?: boolean) => headerRoom(header.current, area, withNotes),
      notesWidth: () => notesWidth(area),
      notesBelow: (below: boolean) => area.closest<HTMLElement>(".game")?.toggleAttribute("data-notes-up", !below),
      footRoom: () => footRoom(area),
      footCovers: () => footCovers(area),
      onRegion: (id: RegionId) => showInHeader(header.current, id),
    };
    const made = controlMap(area, wrapper.current, { w, h }, saved, frame);
    control.current = made;
    const unwatch = watchNotes(area, made, regionShower);
    const unwatchCovers = watchCovers(area, wrapper.current);
    const unwatchChips = watchChipWheel(area);
    return () => {
      unwatch();
      unwatchChips();
      unwatchCovers();
      made.dispose();
      control.current = null;
    };
    // The layout is the same object for a map of the same size (layoutFor), so the size stands for it.
  }, [mode, w, h]);

  // The scoring walk (#777) zooms to each region it shows, and back to the whole map when it ends.
  const scoring = useContext(ScoringFocus);
  const walked = useRef(false);
  useEffect(() => {
    if (scoring !== null) {
      walked.current = true;
      showRegion(scoring);
    } else if (walked.current) {
      walked.current = false;
      control.current?.whole();
    }
    // The region it shows is what makes it zoom; the layout is the same object for a map of the same size.
  }, [scoring, mode, w, h]);
  // A move playing (#885) moves the map to the region of each event as the region changes, and back to the whole map
  // when the move ends, unless a scoring walk takes over from it.
  const moveRegion = move?.region ?? null;
  const moved = useRef(false);
  useEffect(() => {
    if (moveRegion !== null) {
      moved.current = true;
      showRegion(moveRegion);
    } else if (move === null && moved.current) {
      moved.current = false;
      if (scoring === null) control.current?.whole();
    }
    // Only a change of region moves the map; the layout is the same object for a map of the same size.
  }, [moveRegion, move === null, mode, w, h]);
  // The tutorial coach's step about a place (#781) brings it into view once: a country is revealed (the map pans, never
  // zooms), a region is zoomed to unless the whole map shows it. Not while a scoring walk or a move plays, and not again
  // for new frames or the player's dragging within the step.
  const coach = useContext(CoachFocus);
  const brought = useRef<string | null>(null);
  useEffect(() => {
    if (coach === null || control.current === null || scoring !== null || move !== null) return;
    if (brought.current === coach.step) return;
    brought.current = coach.step;
    if ("country" in coach.place) markers.reveal(coach.place.country);
    else if (!control.current.isWhole()) showRegion(coach.place.region);
    // The step names what to bring into view; the layout is the same object for a map of the same size.
  }, [coach?.step, scoring !== null, move === null, mode, w, h]);
  /** A move the player asks for with a button: the tap after it is aimed at what it shows (MapControl.playerMoved). */
  const byPlayer = (moveMap: () => void): void => {
    control.current?.playerMoved();
    moveMap();
  };
  const stepBy = (by: 1 | -1): void => {
    if (layout === undefined || pub.map === undefined) return;
    const id = stepRegion(regionCycle(layout, pub.map), control.current?.region(), by);
    if (id !== undefined) byPlayer(() => showRegion(id));
  };

  const country = open === null ? undefined : pub.map?.countries.find((c) => c.id === open.country);
  const details =
    open === null || country === undefined || layout === undefined ? undefined : (
      <CountryDetails
        facts={countryFacts(pub, layout, country)}
        why={picks?.choices.get(country.id)?.why}
        place={open.place}
        onClose={closeDetails}
      />
    );

  return (
    <MapPanel
      pub={pub}
      touched={touched}
      beat={next.beat}
      fx={move?.fx ?? undefined}
      homePulse={homePulse}
      mode={mode}
      zoom={zoom}
      layout={layout}
      picks={mode === "list" ? listPicks : picks}
      markers={markers}
      details={details}
      pointed={open?.country}
      viewportRef={viewport}
      wrapperRef={wrapper}
      headerRef={header}
      on={{
        mode: setMode,
        zoom: setZoom,
        region: (id) => byPlayer(() => showRegion(id)),
        whole: () => byPlayer(() => control.current?.whole()),
        step: stepBy,
      }}
    />
  );
}

/**
 * Wrapped in `memo`, so it redraws only when the frame's public part, events or choices change. A memo element is
 * not a plain function, so the test walkers that call function components directly (testMode/promptTree.ts,
 * online/test/screenTree.ts) step over it instead of calling its hooks; MapPanel's own tests cover the map.
 */
export const ZoomableMap = memo(ZoomableMapInner);
