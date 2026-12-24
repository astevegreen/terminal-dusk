// One country on the drawn map (L2, #465; plaques and badges, #772). Its centre sits at its place in the layout,
// and it is drawn at the same size on screen at every zoom (drawnMap.css undoes the wrapper's scale). It holds both
// of its forms, and the wrapper's `data-form` (written by mapControl.ts when the view settles, never through a React
// render) shows one: the plaque, with its short name, a battleground mark, LIO's influence, its stability and SAE's
// influence, the controller's colour along the top; or the badge, its net influence, filled in the controller's
// colour when controlled, outlined in the leader's when only ahead, "=" when tied, a dot when empty, a ring on a
// battleground. A reader hears the full line in words instead. `memo` with plain-value props, so a frame redraws
// only the markers whose numbers changed.
// Every marker is one button the size of its tap target. When a decision asks for a country (L7, #487), the
// countries you may pick glow and their button is named after the choice, which the keyboard reaches with Tab; the
// rest dim, and one with a reason (#916) is reached with Tab too, reads it in its name and sends nothing.
// What a tap does is the map's call (ZoomableMap.tsx): pick, zoom into the region, or open the details.
import type { CountryId } from "@terminal-dusk/engine";
import { memo } from "react";
import type { FocusEvent, MouseEvent } from "react";
import { Diamond } from "../icons.tsx";
import type { Point } from "./layout.ts";
import { byMouse } from "./mapTaps.ts";
import type { CountryFx } from "../movePlayer/countryBeat.ts";
import type { Beat } from "./pulse.ts";
import "./countryFx.css";

/** How a click on a marker came: by the keyboard or a screen reader (no place), or a pointer at a screen point. */
/** How a tap came: from the keyboard, or from a pointer at a place, `mouse` when the pointer is a mouse (#877). */
export type TapHow = { keyboard: true } | { keyboard: false; at: Point; mouse?: boolean };

/** What the map does with a marker. Kept the same from frame to frame (ZoomableMap), so `memo` still holds. */
export type MarkerHandlers = {
  /** A click on the marker's button. */
  tap: (country: CountryId, how: TapHow) => void;
  /** The keyboard's focus came to a glowing country's button, or a dimmed one's with a reason: the map moves to show it. */
  reveal: (country: CountryId) => void;
};

/** "glow": you may pick it now; "dim": a country decision waits, but not for this one; null: none waits. */
export type PickState = "glow" | "dim" | null;

/** Who is ahead in a country, for its badge: "empty" when neither side has influence there. */
export type Lead = "lio" | "sae" | "tie" | "empty";

export type MarkerProps = {
  id: CountryId;
  name: string;
  short: string;
  /** Its region's name, for a reader. */
  region: string;
  /** Its centre in the layout. */
  x: number;
  y: number;
  lio: number;
  sae: number;
  stability: number;
  /** "lio", "sae" or "none", from the engine's controller. */
  control: string;
  battleground: boolean;
  /** The latest frame's events touched this country. */
  touched: boolean;
  /** On a touched country, the pulse's beat (pulse.ts): its change starts the pulse again. */
  pulse?: Beat | undefined;
  /** The beat of a move playing on this country (#887): its draw, the numbers that rise, the control that sweeps. */
  fx?: CountryFx | undefined;
  /** Whether you may pick it now (L7, #487). */
  pick?: PickState | undefined;
  /** The choice's text when it glows, such as "Place in Ukraine": its button's name starts with it. */
  choice?: string | undefined;
  /** Why its choice cannot be taken now (#916), such as a closed region: read with it, and shown on hover. */
  why?: string | undefined;
  /** On a glowing country, what its choice costs or needs: `mark` on the map, `says` in words; `crisis`, it causes one. */
  mark?: string | undefined;
  says?: string | undefined;
  crisis?: true | undefined;
  /** What a click does; left out, the marker is drawn with no button (a test, or a map nobody plays on). */
  on?: MarkerHandlers | undefined;
};

/** The draw beside a country (#903): the number alone, named for a screen reader when it is a Contingency draw (#1027). */
function DrawChip({ fx }: Readonly<{ fx: CountryFx }>) {
  const label = fx.chipName ? { role: "img", "aria-label": fx.chipName } : { "aria-hidden": true };
  return (
    <span className="dm-draw" {...label}>
      {fx.chip}
    </span>
  );
}

/** Where a home box's centre goes, as CSS: on `at`, the end of its links (homeBoxes.css centres the box on it). */
export const placeOf = (at: Point) => ({ left: at.x, top: at.y });

const SIDE_TEXT: Readonly<Record<string, string>> = { lio: "LIO controls it", sae: "SAE controls it" };

/** Who is ahead, from both sides' influence. */
export const leadOf = (lio: number, sae: number): Lead => {
  if (lio === 0 && sae === 0) return "empty";
  if (lio === sae) return "tie";
  return lio > sae ? "lio" : "sae";
};

/** What the badge shows: the net influence, "=" when tied, a dot when empty. */
export const badgeText = (lio: number, sae: number): string => {
  const lead = leadOf(lio, sae);
  if (lead === "empty") return "·";
  if (lead === "tie") return "=";
  return String(Math.abs(lio - sae));
};

/** The country in words after its name or its choice: region, both influences, stability, battleground, control. */
export const numbersText = (p: Readonly<MarkerProps>): string =>
  `${p.region}, LIO ${p.lio}, SAE ${p.sae}, stability ${p.stability}${p.battleground ? ", battleground" : ""}, ${
    SIDE_TEXT[p.control] ?? "nobody controls it"
  }`;

/** The marker's whole line, for a screen reader. */
export const markerText = (p: Readonly<MarkerProps>): string => `${p.name}: ${numbersText(p)}`;

/** A glowing country's button name: "Place in Ukraine: Eastern Europe, LIO 1, SAE 0, stability 2, …". */
export const pickText = (p: Readonly<MarkerProps>): string => `${p.choice ?? p.name}: ${numbersText(p)}`;

/** `text`, then more about the country's choice when there is any: why it cannot be taken (#916), or what it costs. */
const withMore = (text: string, more: string | undefined): string => (more === undefined ? text : `${text}. ${more}`);

/** Whether the keyboard (not a pointer) brought the focus here; a browser without `:focus-visible` counts it so. */
function byKeyboard(target: Element): boolean {
  try {
    return target.matches(":focus-visible");
  } catch {
    return true;
  }
}

/** How the click came: detail 0 is the keyboard's or a screen reader's. */
const howOf = (event: MouseEvent<HTMLButtonElement>): TapHow =>
  event.detail === 0
    ? { keyboard: true }
    : { keyboard: false, at: { x: event.clientX, y: event.clientY }, mouse: byMouse(event) };

/**
 * The marker's button: a glowing country's names its choice and takes the keyboard; a dimmed one with a reason (`hover`,
 * why its choice cannot be taken) takes it too, read as disabled, and a keyboard press opens its details (#916); any
 * other's opens its details from a pointer only.
 */
function MarkerButton({
  id,
  text,
  on,
  choice,
  hover,
}: Readonly<{
  id: CountryId;
  text: string;
  on: MarkerHandlers;
  choice: string | undefined;
  hover: string | undefined;
}>) {
  const glows = choice !== undefined;
  return (
    <button
      type="button"
      className={glows ? "dm-pick" : "dm-tap"}
      data-choice={choice}
      tabIndex={glows || hover !== undefined ? undefined : -1}
      title={hover}
      aria-disabled={hover === undefined || glows ? undefined : true}
      onClick={(event: MouseEvent<HTMLButtonElement>) => on.tap(id, howOf(event))}
      onFocus={(event: FocusEvent<HTMLButtonElement>) => {
        if ((glows || hover !== undefined) && byKeyboard(event.currentTarget)) on.reveal(id);
      }}
    >
      <span className="dm-sr">{text}</span>
    </button>
  );
}

/** What the marker says for the choice it is part of: a glowing country's choice, its button's words and its mark. */
function pickOf(props: Readonly<MarkerProps>) {
  const glows = props.pick === "glow" && props.choice !== undefined;
  const why = props.pick === "dim" ? props.why : undefined;
  return glows
    ? {
        choice: props.choice,
        why,
        text: withMore(pickText(props), props.says),
        more: props.says,
        mark: props.mark,
      }
    : { choice: undefined, why, text: withMore(markerText(props), why), more: why, mark: undefined };
}

/** Influence rising or falling over the country on this beat. */
function Rises({ fx }: Readonly<{ fx: NonNullable<MarkerProps["fx"]> }>) {
  return fx.rises.map((rise, i) => (
    <span key={`${fx.id}-${rise.side}`} className="dm-rise" data-side={rise.side} data-slot={i} aria-hidden="true">
      {rise.text}
    </span>
  ));
}

function MarkerInner(props: Readonly<MarkerProps>) {
  const { id, name, short, x, y, lio, sae, stability, control, battleground, touched, pulse, fx, pick, on } = props;
  const { choice, why, text, more, mark: says } = pickOf(props);
  // In the plaque it is a box of the number row, as the rows of plaques have no room between them; a badge has it below.
  const mark = says !== undefined && (
    <span className="dm-mark" data-crisis={props.crisis} aria-hidden="true">
      {says}
    </span>
  );
  return (
    <li
      className="dm-marker"
      data-country={id}
      data-control={control}
      data-lead={leadOf(lio, sae)}
      data-battleground={battleground ? "true" : undefined}
      data-touched={touched ? "true" : undefined}
      data-pulse={touched ? pulse : undefined}
      data-pick={pick ?? undefined}
      data-fx={fx === undefined ? undefined : fx.id % 2}
      data-ticked={fx === undefined || fx.ticked.length === 0 ? undefined : fx.ticked.join(" ")}
      data-sweep={fx?.sweepFrom == null ? undefined : "true"}
      data-from={fx?.sweepFrom ?? undefined}
      title={name}
      data-why={why === undefined ? undefined : "true"}
      style={{ left: x, top: y }}
    >
      {on === undefined ? (
        <span className="dm-sr">{text}</span>
      ) : (
        <MarkerButton
          id={id}
          text={text}
          on={on}
          choice={choice}
          hover={more === undefined ? undefined : withMore(name, more)}
        />
      )}
      <span className="dm-plaque" aria-hidden="true">
        <span className="dm-name">
          {short}
          {battleground && (
            <span className="dm-bg">
              <Diamond />
            </span>
          )}
        </span>
        <span className="dm-nums">
          <span className="dm-lio">{lio}</span>
          <span className="dm-stab">{stability}</span>
          <span className="dm-sae">{sae}</span>
          {mark}
        </span>
      </span>
      <span className="dm-badge" aria-hidden="true">
        <span className="dm-badge-n">{badgeText(lio, sae)}</span>
      </span>
      {mark}
      {fx?.chip != null && <DrawChip fx={fx} />}
      {fx !== undefined && <Rises fx={fx} />}
    </li>
  );
}

export const Marker = memo(MarkerInner);
