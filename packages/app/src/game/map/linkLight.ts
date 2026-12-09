// The neighbour line a mouse points at (#880): lines are quiet until the country under the pointer is one end of them.
// The pointer's lines are marked data-point straight on the drawing, outside React renders (as the map's zoom is,
// Decision 6); the lines of a country that is tapped or offered are marked data-lit by DrawnMap.
import type { PointerEvent } from "react";

const linesOf = (world: Element, country: string): Element[] =>
  [...world.querySelectorAll(".dm-link")].filter(
    (line) => (line as SVGElement).dataset["a"] === country || (line as SVGElement).dataset["b"] === country,
  );

/**
 * Marks (or clears) the lines of the country whose marker the mouse entered or left. A finger does not hover: its
 * `pointerover` has no `pointerout` after a tap, so a touch would leave the lines marked (a tap lights them through
 * data-lit instead). Moving between a marker's own parts is not leaving it.
 */
export function pointAt(event: PointerEvent<HTMLElement>, on: boolean): void {
  if (event.pointerType !== "mouse") return;
  const marker = (event.target as Element).closest<HTMLElement>(".dm-marker");
  const world = event.currentTarget.closest(".dm-world");
  const country = marker?.dataset["country"];
  if (country === undefined || world === null) return;
  if (!on && event.relatedTarget instanceof Node && marker?.contains(event.relatedTarget) === true) return;
  for (const line of linesOf(world, country)) line.toggleAttribute("data-point", on);
}

/**
 * Puts out every pointed-at line (it listens on the map's viewport, where the drag's capture goes): a `pointercancel`, or a drag that takes the pointer's capture (`lostpointercapture`),
 * can end a mouse's stay over a marker with no `pointerout`, which would leave the lines marked until the mouse
 * entered and left again.
 */
export function clearPoint(event: PointerEvent<HTMLElement>): void {
  const here = event.currentTarget;
  const world = here.closest(".dm-world") ?? here.querySelector(".dm-world");
  for (const line of world?.querySelectorAll(".dm-link[data-point]") ?? [])
    delete (line as SVGElement).dataset["point"];
}
