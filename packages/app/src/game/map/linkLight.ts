// The neighbour line a mouse points at (#880): lines are quiet until the country under the pointer is one end of them.
// The pointer's lines are marked data-point straight on the drawing, outside React renders (as the map's zoom is,
// Decision 6); the lines of a country that is tapped, touched or offered are marked data-lit by DrawnMap.
import type { PointerEvent } from "react";

const linesOf = (world: Element, country: string): Element[] =>
  [...world.querySelectorAll(".dm-link")].filter(
    (line) => (line as SVGElement).dataset["a"] === country || (line as SVGElement).dataset["b"] === country,
  );

/** Marks (or clears) the lines of the country whose marker the pointer entered or left. */
export function pointAt(event: PointerEvent<HTMLElement>, on: boolean): void {
  const marker = (event.target as Element).closest<HTMLElement>(".dm-marker");
  const world = event.currentTarget.closest(".dm-world");
  const country = marker?.dataset["country"];
  if (country === undefined || world === null) return;
  for (const line of linesOf(world, country)) line.toggleAttribute("data-point", on);
}
