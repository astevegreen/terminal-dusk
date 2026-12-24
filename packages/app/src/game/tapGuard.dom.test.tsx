// @vitest-environment happy-dom
// A finger's tap that lands just after the map area changed height (the lasting chips' row going or coming on a phone)
// answers only when it lands on the country it was aimed at (ZoomableMap.tsx, mapTaps.ts aimedElsewhere). The map runs
// in a stand-in page, which has no layout: this test gives the map area its size and says when it changed.
import type { AnswerValue } from "@terminal-dusk/engine";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../test/screen.ts";
import type { View } from "./map/fitTransform.ts";
import { layoutFor } from "./map/layoutFor.ts";
import { RESIZE_TAP_GUARD_MS } from "./map/mapControl.ts";
import { onScreen } from "./map/markerForm.ts";
import { baseFrame, map, withMap } from "./test/mapFixture.ts";
import { ZoomableMap } from "./ZoomableMap.tsx";

const pub = withMap(baseFrame()).view.public;
const { countries } = layoutFor(map);
const ids = Object.keys(countries);
const answerFor = (country: string): AnswerValue => ({ kind: "placeInfluence", country });

describe("a tap just after the map changed height", () => {
  const { screen, render } = testScreen();
  let height = 390;
  let now = 1000;
  let resized: (() => void)[] = [];
  beforeEach(() => {
    [height, now, resized] = [390, 1000, []];
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => height);
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(told: () => void) {
          resized.push(told);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const view = (): View => {
    const { transform } = screen.querySelector<HTMLElement>(".dm-world")!.style;
    const [x, y, scale] = [...transform.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)].map((m) => Number(m[0]));
    return { x: x!, y: y!, scale: scale! };
  };
  const tap = (id: string): Promise<void> => {
    const { x, y } = onScreen(view(), countries[id]!);
    const event = new MouseEvent("click", { bubbles: true, detail: 1, clientX: x, clientY: y });
    // A click that names its pointer as a mouse picks at once; the guard is the same for both.
    Object.defineProperty(event, "pointerType", { value: "mouse" });
    return act(async () => {
      screen.querySelector(`.dm-marker[data-country="${id}"] button`)!.dispatchEvent(event);
    });
  };
  /** Mounts the map with every country to pick, then changes its height; gives the answers and the country that moved most. */
  const shrunk = async (from = 390, to = 200) => {
    height = from;
    const onAnswer = vi.fn();
    const choices = ids.map((id) => ({ text: id, value: answerFor(id), country: id }));
    await render(<ZoomableMap pub={pub} choices={choices} onAnswer={onAnswer} />);
    const was = view();
    height = to;
    await act(async () => resized.forEach((told) => told()));
    const moved = (id: string): number => {
      const [a, b] = [onScreen(was, countries[id]!), onScreen(view(), countries[id]!)];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const byMove = [...ids].sort((a, b) => moved(a) - moved(b));
    return { onAnswer, far: byMove.at(-1)!, moved };
  };

  it("picks nothing where another country, or none, stood a moment before", async () => {
    const { onAnswer, far, moved } = await shrunk();
    expect(moved(far)).toBeGreaterThan(44);
    await tap(far);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("picks that country once the moment has passed", async () => {
    const { onAnswer, far } = await shrunk();
    now += RESIZE_TAP_GUARD_MS;
    await tap(far);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answerFor(far));
  });

  it.each(["Whole map", "Next region"])("picks a country at once after the player's own %s button", async (name) => {
    const { onAnswer, far } = await shrunk();
    const asked = [...screen.querySelectorAll("button")].find(
      (b) => (b.getAttribute("aria-label") ?? b.textContent) === name,
    )!;
    await act(async () => asked.click());
    await tap(far);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answerFor(far));
  });

  it("picks a country that hardly moved at once", async () => {
    const { onAnswer, far, moved } = await shrunk(200, 196);
    expect(moved(far)).toBeGreaterThan(0);
    expect(moved(far)).toBeLessThan(22);
    await tap(far);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answerFor(far));
  });
});
