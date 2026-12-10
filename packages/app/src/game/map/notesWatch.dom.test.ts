// @vitest-environment happy-dom
// The move's notes' observer on a real `.game > .dm-area + .move-notes` tree (#1028): it finds the notes by the real
// selector, and it ignores a tap on the notes for a moment after their content changed, so a note that lands under a
// finger already on its way to a country does not take that tap. No animation: only the time of the last change.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MapControl } from "./mapControlTypes.ts";
import { NOTES_TAP_GUARD_MS, watchNotes } from "./notesWatch.ts";

let report: ((entries: { contentRect: { height: number } }[]) => void) | undefined;
class FakeResizeObserver {
  constructor(fn: typeof report) {
    report = fn;
  }
  observe(): void {}
  disconnect(): void {}
}

let now = 1000;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  report = undefined;
  now = 1000;
  document.body.innerHTML = "";
});

/** A game with its map area and its notes (one chip button inside), the notes over the area's one marker. */
function build() {
  document.body.innerHTML =
    '<div class="game"><div class="dm-area"><span class="dm-marker"></span></div><div class="move-notes"><button>chip</button></div></div>';
  const area = document.querySelector<HTMLElement>(".dm-area")!;
  const notes = document.querySelector<HTMLElement>(".move-notes")!;
  const chip = notes.querySelector("button")!;
  const rect = (left: number, right: number): DOMRect =>
    ({ left, right, top: 0, bottom: 50, width: right - left }) as DOMRect;
  area.querySelector(".dm-marker")!.getBoundingClientRect = () => rect(150, 250);
  notes.getBoundingClientRect = () => rect(100, 200);
  const made = { resize: vi.fn(), aimed: () => "east", isWhole: () => false } as unknown as MapControl;
  const shown = vi.fn();
  const stop = watchNotes(area, made, { current: shown });
  const taps = vi.fn();
  chip.addEventListener("click", taps);
  chip.addEventListener("pointerdown", taps);
  return { area, notes, chip, made, shown, stop, taps };
}

/** Lets the notes' content change and the observer see it. */
async function changeNotes(notes: HTMLElement): Promise<void> {
  notes.append(document.createTextNode(" more"));
  await Promise.resolve();
}

describe("watching the move's notes in a real tree", () => {
  it("finds the notes beside the map by the real selector and frames the aimed region when they grow over a country", () => {
    const { made, shown } = build();
    report?.([{ contentRect: { height: 40 } }]);
    report?.([{ contentRect: { height: 80 } }]);
    expect((made.resize as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(1);
    expect(shown).toHaveBeenCalledWith("east");
  });

  it("a tap on the notes right after their content changed does nothing", async () => {
    const { notes, chip, taps } = build();
    await changeNotes(notes);
    now += NOTES_TAP_GUARD_MS - 1;
    chip.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
    chip.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
    expect(taps).not.toHaveBeenCalled();
  });

  it("a tap on the notes after the guard time counts", async () => {
    const { notes, chip, taps } = build();
    await changeNotes(notes);
    now += NOTES_TAP_GUARD_MS + 1;
    chip.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
    expect(taps).toHaveBeenCalledOnce();
  });

  it("a tap on the notes that were there from the start counts", () => {
    const { chip, taps } = build();
    chip.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
    expect(taps).toHaveBeenCalledOnce();
  });

  it("the guard goes when watching stops", async () => {
    const { notes, chip, stop, taps } = build();
    await changeNotes(notes);
    stop();
    chip.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
    expect(taps).toHaveBeenCalledOnce();
  });
});
