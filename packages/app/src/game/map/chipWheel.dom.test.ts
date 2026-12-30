// @vitest-environment happy-dom
// The wheel over a lasting chip reaches the map's area (chipWheel.ts); chipsWheel.e2e.ts zooms the real map by it.
import { afterEach, expect, it, vi } from "vitest";
import { watchChipWheel } from "./chipWheel.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

function page() {
  document.body.innerHTML = `<div class="game"><div class="dm-view"></div><div class="lasting-dock">
    <button class="lasting-chip"><span></span></button><div class="lasting-list"><p></p></div></div><p class="other"></p></div>`;
  const area = document.querySelector<HTMLElement>(".dm-view")!;
  area.getBoundingClientRect = () => ({ left: 0, right: 100, top: 50, bottom: 90 }) as DOMRect;
  const heard = vi.fn<(event: WheelEvent) => void>();
  area.addEventListener("wheel", heard);
  const wheel = (selector: string, clientX = 20, clientY = 60): WheelEvent => {
    const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -40, deltaMode: 1 });
    // happy-dom's wheel event takes no place from its settings.
    Object.assign(event, { clientX, clientY });
    document.querySelector(selector)!.dispatchEvent(event);
    return event;
  };
  return { heard, wheel, unwatch: watchChipWheel(area) };
}

it("hands the wheel over a chip to the map, with its step", () => {
  const { heard, wheel } = page();
  const event = wheel(".lasting-chip span");
  expect(heard).toHaveBeenCalledTimes(1);
  expect(heard.mock.calls[0]![0]).toMatchObject({ deltaY: -40, deltaMode: 1 });
  expect(event.defaultPrevented).toBe(true);
});

it.each([
  ["the open list, which scrolls", ".lasting-list p", 60],
  ["something else beside the map", ".other", 60],
  ["a chip in a row of its own above the map", ".lasting-chip", 20],
])("leaves the map alone over %s", (_what, selector, y) => {
  const { heard, wheel } = page();
  expect(wheel(selector, 20, y).defaultPrevented).toBe(false);
  expect(heard).not.toHaveBeenCalled();
});

it("stops when the map goes", () => {
  const { heard, wheel, unwatch } = page();
  unwatch();
  wheel(".lasting-chip");
  expect(heard).not.toHaveBeenCalled();
});
