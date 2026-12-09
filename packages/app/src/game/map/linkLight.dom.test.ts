// @vitest-environment happy-dom
// The neighbour lines a mouse points at (#880): marked while the mouse is over a country's marker, never by a finger,
// and not put out by moving between the marker's own parts.
import type { PointerEvent } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { clearPoint, pointAt } from "./linkLight.ts";

let world: HTMLElement;
let markers: HTMLElement;
let plaque: HTMLElement;
let badge: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = `<div class="dm-world">
    <svg><line class="dm-link" data-a="cuba" data-b="haiti"></line><line class="dm-link" data-a="iran" data-b="iraq"></line></svg>
    <ul><li class="dm-marker" data-country="cuba"><span class="dm-plaque"></span><span class="dm-badge"></span></li></ul>
  </div>`;
  world = document.querySelector<HTMLElement>(".dm-world")!;
  markers = world.querySelector<HTMLElement>("ul")!;
  plaque = world.querySelector<HTMLElement>(".dm-plaque")!;
  badge = world.querySelector<HTMLElement>(".dm-badge")!;
});

const event = (target: Element, pointerType: string, relatedTarget: Element | null = null) =>
  ({ target, currentTarget: markers, pointerType, relatedTarget }) as unknown as PointerEvent<HTMLElement>;
const marked = (): (string | null)[] =>
  [...world.querySelectorAll(".dm-link[data-point]")].map((l) => l.getAttribute("data-a"));

describe("pointing at a country's marker", () => {
  it("marks only that country's lines while a mouse is over it, and clears them when it leaves", () => {
    pointAt(event(plaque, "mouse"), true);
    expect(marked()).toEqual(["cuba"]);
    pointAt(event(plaque, "mouse"), false);
    expect(marked()).toEqual([]);
  });

  it("is not marked by a finger or a pen, so a tap cannot leave the lines marked", () => {
    for (const kind of ["touch", "pen"]) {
      pointAt(event(plaque, kind), true);
      expect(marked(), kind).toEqual([]);
    }
  });

  it("keeps the lines marked when the mouse moves between the marker's own parts, and clears them when it leaves", () => {
    pointAt(event(plaque, "mouse"), true);
    pointAt(event(plaque, "mouse", badge), false);
    expect(marked()).toEqual(["cuba"]);
    pointAt(event(plaque, "mouse", world), false);
    expect(marked()).toEqual([]);
  });

  it("puts the lines out from the map's viewport (an ancestor of the world), where a drag's pointer capture goes", () => {
    const view = document.createElement("div");
    view.className = "dm-view";
    world.before(view);
    view.append(world);
    pointAt(event(plaque, "mouse"), true);
    expect(marked()).toEqual(["cuba"]);
    clearPoint({ currentTarget: view } as unknown as PointerEvent<HTMLElement>);
    expect(marked()).toEqual([]);
  });

  it("puts the lines out when called from inside the world too", () => {
    pointAt(event(plaque, "mouse"), true);
    clearPoint(event(plaque, "mouse"));
    expect(marked()).toEqual([]);
  });
});
