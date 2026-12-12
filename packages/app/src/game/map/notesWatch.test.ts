// The move's notes' observer (notesWatch.ts): a change of their height measures the map again, and frames the aimed
// region anew with the latest render's zoom, not the one from the render the effect ran in (#988).
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MapControl } from "./mapControlTypes.ts";
import { watchNotes } from "./notesWatch.ts";

type Box = { left: number; right: number; top: number; bottom: number; width: number };
const box = (left: number, right: number): Box => ({ left, right, top: 0, bottom: 50, width: right - left });

let report: ((entries: { contentRect: { height: number } }[]) => void) | undefined;
let disconnected = false;
class FakeObserver {
  constructor(fn: typeof report) {
    report = fn;
  }
  observe(): void {}
  disconnect(): void {
    disconnected = true;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  report = undefined;
  disconnected = false;
});

function setUp(markerAt: Box, aimed: string | undefined = "east") {
  vi.stubGlobal("ResizeObserver", FakeObserver);
  const notes = { getBoundingClientRect: () => box(100, 200) };
  const area = {
    closest: () => ({ querySelectorAll: () => [notes] }),
    querySelectorAll: () => [{ getBoundingClientRect: () => markerAt }],
  } as unknown as HTMLElement;
  const made = {
    resize: vi.fn(),
    aimed: () => aimed,
    isWhole: () => false,
  } as unknown as MapControl;
  return { area, made, resize: made.resize as ReturnType<typeof vi.fn> };
}
const grew = (height: number) => report?.([{ contentRect: { height } }]);

describe("watching the move's notes", () => {
  it("measures again and frames the aimed region when the notes grow over a country", () => {
    const { area, made, resize } = setUp(box(150, 250));
    const shown = vi.fn();
    watchNotes(area, made, { current: shown });
    grew(40);
    expect(resize).not.toHaveBeenCalled();
    grew(80);
    expect(resize).toHaveBeenCalledOnce();
    expect(shown).toHaveBeenCalledWith("east");
  });

  it("measures again but leaves the view when the notes lie over no country", () => {
    const { area, made, resize } = setUp(box(300, 400));
    const shown = vi.fn();
    watchNotes(area, made, { current: shown });
    grew(40);
    grew(80);
    expect(resize).toHaveBeenCalledOnce();
    expect(shown).not.toHaveBeenCalled();
  });

  it("frames with the zoom of the latest render, read through the ref when the notes change", () => {
    const { area, made } = setUp(box(150, 250));
    const first = vi.fn();
    const latest = vi.fn();
    const ref = { current: first };
    watchNotes(area, made, ref);
    ref.current = latest;
    grew(40);
    grew(80);
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith("east");
  });

  it("stops watching when disposed", () => {
    const { area, made } = setUp(box(150, 250));
    watchNotes(area, made, { current: vi.fn() })();
    expect(disconnected).toBe(true);
  });
});
