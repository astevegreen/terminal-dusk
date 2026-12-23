// A tapped country's details box (#772; docs/design/screen-layout.md, Country details): the country in words, beside
// it on the map. It sits inside the map's moving wrapper, anchored at the country and kept at its screen size like
// the markers (drawnMap.css), so it rides pan and zoom with no code. It is a dialog that is not modal: focus moves
// into it, and Escape, a tap outside it, or something else opening (openOne.ts, principle 5) closes it; ZoomableMap
// then puts focus back on the country. Decision (architect) on #772.
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { announceOpen, onOtherOpen } from "../openOne.ts";
import type { CountryFacts } from "./countryFacts.ts";
import { DETAILS_H_GUESS, DETAILS_W } from "./detailsPlace.ts";
import type { DetailsPlace } from "./detailsPlace.ts";
import type { Size } from "./layout.ts";

/**
 * The box's size as it would be with no height limit. While a limit holds the box to the area it scrolls, and its
 * scrollHeight is the whole content, so the borders (offset less client) are added to that. Zero sizes (nothing is
 * drawn, as in a test) fall back to the guess.
 */
export function naturalSize(el: HTMLElement): Size {
  const borders = el.offsetHeight - el.clientHeight;
  const h = Math.max(el.offsetHeight, el.scrollHeight + borders);
  return { w: el.offsetWidth || DETAILS_W, h: h || DETAILS_H_GUESS };
}

/** The shift and the height limit, as the stylesheet reads them (markers.css). */
function boxStyle(at: DetailsPlace): CSSProperties | undefined {
  if (at.dx === 0 && at.dy === 0 && at.maxH === undefined) return undefined;
  return {
    translate: `${at.dx}px ${at.dy}px`,
    ...(at.maxH === undefined ? {} : { maxHeight: at.maxH, overflowY: "auto" as const }),
  };
}

const CONTROL: Readonly<Record<string, string>> = { lio: "LIO controls it", sae: "SAE controls it" };

type DetailsProps = {
  facts: CountryFacts;
  /** Why the waiting decision's choice of this country cannot be taken (#916), such as a closed region; or none. */
  why?: string | undefined;
  /** Where it opens, for a box of the given size: asked with a guess at first, then with the box as drawn (#839). */
  place: (box: Size) => DetailsPlace;
  /** Closes the box; ZoomableMap then returns focus to the country. */
  /** Closes the box; `refocus` asks for focus back on its country, false when another thing that opened has it. */
  onClose: (how: { refocus: boolean }) => void;
};

function CountryDetailsInner({ facts, why, place, onClose }: Readonly<DetailsProps>) {
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const [at, setAt] = useState<DetailsPlace>(() => place({ w: DETAILS_W, h: DETAILS_H_GUESS }));
  // Before the first paint, the box is measured as drawn (its height follows the text sizes) and placed to fit.
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const next = place(naturalSize(el));
    setAt((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  }, [place, facts.id]);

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
      data-side={at.side}
      data-grow={at.grow}
      style={{ left: facts.x, top: facts.y }}
    >
      {/* The anchor above is a point at the country; the box beside it is the dialog. */}
      <dialog ref={box} open className="dm-details-box" aria-label={facts.name} tabIndex={-1} style={boxStyle(at)}>
        {/* The name and Close stay in view while the rest scrolls, on a phone whose map is short. */}
        <div className="dm-details-head">
          <h3 className="dm-details-name">{facts.name}</h3>
          <button type="button" className="dm-details-close" onClick={() => onClose({ refocus: true })}>
            Close
          </button>
        </div>
        {why !== undefined && <p className="dm-details-why">{why}</p>}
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
      </dialog>
    </div>
  );
}

/** In `memo`, so the test walkers that call components directly step over its hooks. */
export const CountryDetails = memo(CountryDetailsInner);
