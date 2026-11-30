// A tapped country's details box (#772; docs/design/screen-layout.md, Country details): the country in words, beside
// it on the map. It sits inside the map's moving wrapper, anchored at the country and kept at its screen size like
// the markers (drawnMap.css), so it rides pan and zoom with no code. It is a dialog that is not modal: focus moves
// into it, and Escape, a tap outside it, or something else opening (openOne.ts, principle 5) closes it; ZoomableMap
// then puts focus back on the country. Decision (architect) on #772.
import { memo, useEffect, useRef } from "react";
import { announceOpen, onOtherOpen } from "../openOne.ts";
import type { CountryFacts } from "./countryFacts.ts";
import type { View } from "./fitTransform.ts";
import type { Size } from "./layout.ts";
import { onScreen } from "./markerForm.ts";

/** The details box's width on screen, in CSS px. */
export const DETAILS_W = 230;
/** The gap between the box and the country's plaque, in CSS px. */
const GAP = 8;

/** Which way the box opens from its country: right of it unless that crosses the map area's right edge; down from
 *  its top half, up from its bottom half. */
export type DetailsPlace = { side: "right" | "left"; grow: "down" | "up" };

/** Where the box opens beside the country at `facts` in `view`, with plaques of `plaque`, on a map area of `screen`. */
export function detailsPlace(
  facts: Pick<CountryFacts, "x" | "y">,
  view: View,
  plaque: Size,
  screen: Size,
): DetailsPlace {
  const at = onScreen(view, facts);
  const side = at.x + plaque.w / 2 + GAP + DETAILS_W > screen.w && at.x - plaque.w / 2 - GAP - DETAILS_W >= 0;
  return { side: side ? "left" : "right", grow: at.y > screen.h / 2 ? "up" : "down" };
}

const CONTROL: Readonly<Record<string, string>> = { lio: "LIO controls it", sae: "SAE controls it" };

type DetailsProps = {
  facts: CountryFacts;
  place: DetailsPlace;
  /** Closes the box; ZoomableMap then returns focus to the country. */
  /** Closes the box; `refocus` asks for focus back on its country, false when another thing that opened has it. */
  onClose: (how: { refocus: boolean }) => void;
};

function CountryDetailsInner({ facts, place, onClose }: Readonly<DetailsProps>) {
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    announceOpen(document, "country");
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") close.current({ refocus: true });
    };
    const onDown = (event: PointerEvent): void => {
      if (!(event.target instanceof Node) || box.current?.contains(event.target) !== true)
        close.current({ refocus: true });
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    const stop = onOtherOpen(document, "country", () => close.current({ refocus: false }));
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
      stop();
    };
  }, [facts.id]);

  return (
    <div
      className="dm-details"
      data-country={facts.id}
      data-side={place.side}
      data-grow={place.grow}
      style={{ left: facts.x, top: facts.y }}
    >
      {/* The anchor above is a point at the country; the box beside it is the dialog. */}
      <dialog ref={box} open className="dm-details-box" aria-label={facts.name} tabIndex={-1}>
        <h3 className="dm-details-name">{facts.name}</h3>
        <dl className="dm-details-facts">
          <dt>Region</dt>
          <dd>{facts.region}</dd>
          <dt>Stability</dt>
          <dd>{facts.stability}</dd>
          <dt>Battleground</dt>
          <dd>{facts.battleground ? "Yes" : "No"}</dd>
          <dt>LIO influence</dt>
          <dd>{facts.lio}</dd>
          <dt>SAE influence</dt>
          <dd>{facts.sae}</dd>
        </dl>
        <p className="dm-details-control" data-control={facts.control}>
          {CONTROL[facts.control] ?? "Nobody controls it"}
        </p>
        <button type="button" className="dm-details-close" onClick={() => onClose({ refocus: true })}>
          Close
        </button>
      </dialog>
    </div>
  );
}

/** In `memo`, so the test walkers that call components directly step over its hooks. */
export const CountryDetails = memo(CountryDetailsInner);
